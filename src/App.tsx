import { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { CONVERSION_GUIDES, GUIDE_BY_SLUG } from './data/guides';
import { CATEGORY_BY_ID, CONVERTER_TOOLS, TOOL_BY_SLUG } from './data/tools';
import {
  buildBreadcrumbLdJson,
  getGuideHref,
  getToolHref,
  parseRoute,
  updateSeoMeta,
} from './lib/router';
import { HomePage } from './pages/HomePage';
import type { ConverterTool } from './types/converter';

// Lazy-load secondary routes so the initial homepage JS bundle stays fast on mobile
const AllToolsPage = lazy(() =>
  import('./pages/AllToolsPage').then((m) => ({ default: m.AllToolsPage }))
);
const GuidesIndexPage = lazy(() =>
  import('./pages/GuidesPage').then((m) => ({ default: m.GuidesIndexPage }))
);
const GuideDetailPage = lazy(() =>
  import('./pages/GuidesPage').then((m) => ({ default: m.GuideDetailPage }))
);
const ToolPage = lazy(() =>
  import('./pages/ToolPage').then((m) => ({ default: m.ToolPage }))
);
const PrivacyPage = lazy(() =>
  import('./pages/InfoPages').then((m) => ({ default: m.PrivacyPage }))
);
const AboutPage = lazy(() =>
  import('./pages/InfoPages').then((m) => ({ default: m.AboutPage }))
);
const TermsPage = lazy(() =>
  import('./pages/InfoPages').then((m) => ({ default: m.TermsPage }))
);
const ContactPage = lazy(() =>
  import('./pages/InfoPages').then((m) => ({ default: m.ContactPage }))
);
const HostingPage = lazy(() =>
  import('./pages/InfoPages').then((m) => ({ default: m.HostingPage }))
);

function getInitialTheme(): 'light' | 'dark' {
  try {
    return localStorage.getItem('nova-theme') === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

export default function App() {
  const [locationState, setLocationState] = useState(() => ({
    pathname: window.location.pathname,
    search: window.location.search,
  }));
  const [theme, setTheme] = useState<'light' | 'dark'>(getInitialTheme);
  const [preloadedFile, setPreloadedFile] = useState<{ slug: string; file: File } | null>(null);

  // Sync Tailwind v4 class-based dark mode
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
    try {
      localStorage.setItem('nova-theme', theme);
    } catch {
      // Ignore storage errors in private sandboxes
    }
  }, [theme]);

  // Listen for browser back/forward navigation
  useEffect(() => {
    const onPopState = () => {
      setLocationState({
        pathname: window.location.pathname,
        search: window.location.search,
      });
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback((path: string, hash?: string) => {
    const [pathnameRaw, searchRaw] = path.split('?');
    const pathname = pathnameRaw || '/';
    const search = searchRaw ? `?${searchRaw}` : '';
    const fullUrl = `${pathname}${search}${hash ? `#${hash}` : ''}`;

    if (window.location.pathname !== pathname || window.location.search !== search) {
      window.history.pushState({}, '', fullUrl);
      setLocationState({ pathname, search });
    }

    if (hash) {
      requestAnimationFrame(() => {
        const el = document.getElementById(hash);
        if (el) el.scrollIntoView({ behavior: 'smooth' });
      });
    } else {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, []);

  const handleSelectToolWithFile = useCallback(
    (tool: ConverterTool, file: File) => {
      setPreloadedFile({ slug: tool.slug, file });
      navigate(getToolHref(tool.slug));
    },
    [navigate]
  );

  const route = parseRoute(locationState.pathname, locationState.search);

  // Update SEO metadata, canonical URL, and Schema.org @graph JSON-LD per route
  useEffect(() => {
    const origin = window.location.origin;

    if (route.type === 'home') {
      updateSeoMeta({
        title: 'Nova Converter – Every File. Every Format. One Simple Tool.',
        description:
          'Convert documents, PDFs, images, spreadsheets, data, and archives directly in your browser. Free online file converter with no account required.',
        path: '/',
        ldJson: {
          '@context': 'https://schema.org',
          '@graph': [
            {
              '@type': 'Organization',
              name: 'Nova Converter',
              url: origin,
              logo: `${origin}/favicon.svg`,
            },
            {
              '@type': 'WebSite',
              name: 'Nova Converter',
              url: origin,
              description:
                'Free browser-based online file conversion tools across PDF, Word, images, spreadsheets, data, and archives.',
            },
            {
              '@type': 'WebApplication',
              name: 'Nova Converter',
              url: origin,
              applicationCategory: 'UtilitiesApplication',
              operatingSystem: 'All',
              description:
                'Convert PDF, Word, images, Excel, CSV, JSON, XML, and archive files directly in your browser with no account required.',
              offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
            },
          ],
        },
      });
    } else if (route.type === 'all-tools') {
      updateSeoMeta({
        title: 'All File Converters | Nova Converter',
        description: `Browse all ${CONVERTER_TOOLS.length} free browser-based converters across PDF, documents, images, spreadsheets, data, and archives.`,
        path: '/all-tools',
        ldJson: {
          '@context': 'https://schema.org',
          '@graph': [
            buildBreadcrumbLdJson([
              { name: 'Home', path: '/' },
              { name: 'All Tools', path: '/all-tools' },
            ]),
          ],
        },
      });
    } else if (route.type === 'guides') {
      updateSeoMeta({
        title: 'Conversion Guides | Nova Converter',
        description: `Read ${CONVERSION_GUIDES.length} practical step-by-step guides for converting Word, PDF, images, and CSV data cleanly in your browser.`,
        path: '/guides',
        ldJson: {
          '@context': 'https://schema.org',
          '@graph': [
            buildBreadcrumbLdJson([
              { name: 'Home', path: '/' },
              { name: 'Guides', path: '/guides' },
            ]),
          ],
        },
      });
    } else if (route.type === 'guide') {
      const guide = GUIDE_BY_SLUG.get(route.slug);
      if (guide) {
        const guidePath = getGuideHref(guide.slug);
        updateSeoMeta({
          title: guide.seoTitle,
          description: guide.seoDescription,
          path: guidePath,
          ldJson: {
            '@context': 'https://schema.org',
            '@graph': [
              {
                '@type': 'TechArticle',
                headline: guide.title,
                description: guide.seoDescription,
                url: `${origin}${guidePath}`,
                publisher: {
                  '@type': 'Organization',
                  name: 'Nova Converter',
                  url: origin,
                },
              },
              buildBreadcrumbLdJson([
                { name: 'Home', path: '/' },
                { name: 'Guides', path: '/guides' },
                { name: guide.title, path: guidePath },
              ]),
            ],
          },
        });
      }
    } else if (route.type === 'privacy') {
      updateSeoMeta({
        title: 'Privacy & File Handling | Nova Converter',
        description:
          'Learn how Nova Converter processes your files locally in your browser with zero remote uploads and automatic memory cleanup.',
        path: '/privacy',
        ldJson: {
          '@context': 'https://schema.org',
          '@graph': [
            buildBreadcrumbLdJson([
              { name: 'Home', path: '/' },
              { name: 'Privacy', path: '/privacy' },
            ]),
          ],
        },
      });
    } else if (route.type === 'about') {
      updateSeoMeta({
        title: 'About Nova Converter | Browser-Based File Conversion',
        description:
          `Learn how Nova Converter runs ${CONVERTER_TOOLS.length} free file converters directly in your browser without accounts or remote uploads.`,
        path: '/about',
        ldJson: {
          '@context': 'https://schema.org',
          '@graph': [
            buildBreadcrumbLdJson([
              { name: 'Home', path: '/' },
              { name: 'About', path: '/about' },
            ]),
          ],
        },
      });
    } else if (route.type === 'terms') {
      updateSeoMeta({
        title: 'Terms of Service | Nova Converter',
        description:
          'Plain-language terms for using Nova Converter free browser-based file conversion tools responsibly.',
        path: '/terms',
        ldJson: {
          '@context': 'https://schema.org',
          '@graph': [
            buildBreadcrumbLdJson([
              { name: 'Home', path: '/' },
              { name: 'Terms of Service', path: '/terms' },
            ]),
          ],
        },
      });
    } else if (route.type === 'contact') {
      updateSeoMeta({
        title: 'Contact & Feedback | Nova Converter',
        description:
          'Support guidance and documentation links for Nova Converter users and site administrators.',
        path: '/contact',
        ldJson: {
          '@context': 'https://schema.org',
          '@graph': [
            buildBreadcrumbLdJson([
              { name: 'Home', path: '/' },
              { name: 'Contact', path: '/contact' },
            ]),
          ],
        },
      });
    } else if (route.type === 'hosting') {
      updateSeoMeta({
        title: 'Hosting & Architecture Guide | Nova Converter',
        description:
          'Technical evaluation for deploying Nova Converter on GoogieHost free shared hosting and static CDN platforms.',
        path: '/hosting',
        ldJson: {
          '@context': 'https://schema.org',
          '@graph': [
            buildBreadcrumbLdJson([
              { name: 'Home', path: '/' },
              { name: 'Hosting Guide', path: '/hosting' },
            ]),
          ],
        },
      });
    } else if (route.type === 'tool') {
      const tool = TOOL_BY_SLUG.get(route.slug);
      if (tool) {
        const toolPath = getToolHref(tool.slug);
        const category = CATEGORY_BY_ID.get(tool.category);
        const crumbs: Array<{ name: string; path: string }> = [
          { name: 'Home', path: '/' },
        ];
        if (category) {
          crumbs.push({
            name: category.name,
            path: `/all-tools?category=${category.id}`,
          });
        }
        crumbs.push({ name: tool.title, path: toolPath });

        updateSeoMeta({
          title: tool.seoTitle,
          description: tool.seoDescription,
          path: toolPath,
          ldJson: {
            '@context': 'https://schema.org',
            '@graph': [
              {
                '@type': 'WebApplication',
                name: `${tool.title} – Nova Converter`,
                url: `${origin}${toolPath}`,
                applicationCategory: 'UtilitiesApplication',
                operatingSystem: 'All',
                description: tool.seoDescription,
                offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
              },
              buildBreadcrumbLdJson(crumbs),
            ],
          },
        });
      }
    } else {
      updateSeoMeta({
        title: 'Page Not Found | Nova Converter',
        description: 'The requested converter page could not be found.',
        path: route.path,
      });
    }
  }, [route]);

  const activeTool = route.type === 'tool' ? TOOL_BY_SLUG.get(route.slug) : undefined;
  const activeGuide = route.type === 'guide' ? GUIDE_BY_SLUG.get(route.slug) : undefined;

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <Header
        currentPath={locationState.pathname}
        theme={theme}
        onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
        onNavigate={navigate}
      />

      <main className="flex-1">
        <Suspense
          fallback={
            <div className="mx-auto max-w-4xl px-4 py-20 text-center text-sm text-slate-500 dark:text-slate-400">
              Loading tool…
            </div>
          }
        >
          {route.type === 'home' && (
            <HomePage
              onNavigate={navigate}
              onSelectToolWithFile={handleSelectToolWithFile}
            />
          )}

          {route.type === 'all-tools' && (
            <AllToolsPage
              initialCategory={route.category}
              onNavigate={navigate}
            />
          )}

          {route.type === 'guides' && <GuidesIndexPage onNavigate={navigate} />}

          {route.type === 'guide' && activeGuide && (
            <GuideDetailPage guide={activeGuide} onNavigate={navigate} />
          )}

          {route.type === 'privacy' && <PrivacyPage onNavigate={navigate} />}

          {route.type === 'about' && <AboutPage onNavigate={navigate} />}

          {route.type === 'terms' && <TermsPage onNavigate={navigate} />}

          {route.type === 'contact' && <ContactPage onNavigate={navigate} />}

          {route.type === 'hosting' && <HostingPage onNavigate={navigate} />}

          {route.type === 'tool' && activeTool && (
            <ToolPage
              tool={activeTool}
              preloadedFile={
                preloadedFile && preloadedFile.slug === activeTool.slug
                  ? preloadedFile.file
                  : null
              }
              onConsumePreloadedFile={() => setPreloadedFile(null)}
              onNavigate={navigate}
            />
          )}

          {route.type === 'not-found' && (
            <div className="mx-auto max-w-xl px-4 py-24 text-center sm:px-6">
              <p className="font-mono text-sm font-semibold text-violet-700 dark:text-violet-400">
                404
              </p>
              <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
                Converter not found
              </h1>
              <p className="mt-3 text-sm text-slate-600 dark:text-slate-400">
                We couldn&apos;t find a tool at <span className="font-mono">{route.path}</span>. Browse all available converters to find the format you need.
              </p>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => navigate('/')}
                  className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 text-sm font-medium text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                >
                  <ArrowLeft className="h-4 w-4" />
                  Back Home
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/all-tools')}
                  className="inline-flex h-10 items-center rounded-lg bg-gradient-to-r from-violet-600 to-blue-600 px-5 text-sm font-semibold text-white hover:opacity-95"
                >
                  Browse All Tools
                </button>
              </div>
            </div>
          )}
        </Suspense>
      </main>

      <Footer onNavigate={navigate} />
    </div>
  );
}
