import fs from 'node:fs';
import path from 'node:path';
import { CONVERSION_GUIDES } from '../src/data/guides';
import { CATEGORY_BY_ID, CONVERTER_TOOLS, TOOL_BY_SLUG, TOOL_CATEGORIES } from '../src/data/tools';

const DIST_DIR = path.resolve(process.cwd(), 'dist');
const PUBLIC_DIR = path.resolve(process.cwd(), 'public');
const TEMPLATE_PATH = path.join(DIST_DIR, 'index.html');

// Set SITE_URL=https://yourdomain.com before `npm run build` to bake your real production domain
// into canonical URLs, og:url, JSON-LD, robots.txt, and sitemap.xml.
const rawSiteUrl = (process.env.SITE_URL || '').trim().replace(/\/+$/, '');
const HAS_REAL_ORIGIN = /^https?:\/\/[^/]+/.test(rawSiteUrl);
const SITEMAP_ORIGIN = HAS_REAL_ORIGIN ? rawSiteUrl : 'https://YOUR-DOMAIN-HERE';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeJsonLd(obj: unknown): string {
  return JSON.stringify(obj).replace(/</g, '\\u003c');
}

function buildPageHtml(
  template: string,
  meta: {
    path: string;
    title: string;
    description: string;
    ldJson: Record<string, unknown>;
    noscriptHtml: string;
  }
): string {
  let html = template;

  html = html.replace(/<title>[\s\S]*?<\/title>/, `<title>${escapeHtml(meta.title)}</title>`);
  html = html.replace(
    /<meta\s+name="description"\s+content="[^"]*"\s*\/>/,
    `<meta name="description" content="${escapeHtml(meta.description)}" />`
  );
  html = html.replace(
    /<meta\s+property="og:title"\s+content="[^"]*"\s*\/>/,
    `<meta property="og:title" content="${escapeHtml(meta.title)}" />`
  );
  html = html.replace(
    /<meta\s+property="og:description"\s+content="[^"]*"\s*\/>/,
    `<meta property="og:description" content="${escapeHtml(meta.description)}" />`
  );
  html = html.replace(
    /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/>/,
    `<meta name="twitter:title" content="${escapeHtml(meta.title)}" />`
  );
  html = html.replace(
    /<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/>/,
    `<meta name="twitter:description" content="${escapeHtml(meta.description)}" />`
  );

  // Replace JSON-LD block safely
  html = html.replace(
    /<script id="nova-ld-json" type="application\/ld\+json">[\s\S]*?<\/script>/,
    `<script id="nova-ld-json" type="application/ld+json">${escapeJsonLd(meta.ldJson)}</script>`
  );

  // Inject production canonical & og:url only when SITE_URL is explicitly configured
  if (HAS_REAL_ORIGIN) {
    const absUrl = `${rawSiteUrl}${meta.path === '/' ? '/' : meta.path}`;
    const canonicalTags = [
      `<link rel="canonical" href="${escapeHtml(absUrl)}" />`,
      `<meta property="og:url" content="${escapeHtml(absUrl)}" />`,
    ].join('\n    ');
    html = html.replace('</head>', `    ${canonicalTags}\n  </head>`);
  }

  // Embed readable semantic fallback inside <div id="root"> for non-JS crawlers.
  // React 19 createRoot().render() replaces this cleanly on client hydration/mount.
  html = html.replace(
    '<div id="root"></div>',
    `<div id="root">${meta.noscriptHtml}</div>`
  );

  return html;
}

function writeRouteHtml(routePath: string, html: string): void {
  if (routePath === '/') {
    fs.writeFileSync(TEMPLATE_PATH, html, 'utf8');
    return;
  }
  const relDir = routePath.replace(/^\/+/, '');
  const targetDir = path.join(DIST_DIR, relDir);
  fs.mkdirSync(targetDir, { recursive: true });
  fs.writeFileSync(path.join(targetDir, 'index.html'), html, 'utf8');
}

function main(): void {
  if (!fs.existsSync(TEMPLATE_PATH)) {
    throw new Error(`Build template not found at ${TEMPLATE_PATH}. Run vite build first.`);
  }
  const baseTemplate = fs.readFileSync(TEMPLATE_PATH, 'utf8');

  const staticRoutes: Array<{
    path: string;
    title: string;
    description: string;
    heading: string;
    body: string;
    priority: string;
    links?: Array<{ href: string; label: string }>;
  }> = [
    {
      path: '/',
      title: 'Nova Converter – Every File. Every Format. One Simple Tool.',
      description:
        'Convert documents, PDFs, images, spreadsheets, data, and archives directly in your browser. Free online file converter with no account required.',
      heading: 'Every File. Every Format. One Simple Tool.',
      body: `Convert documents, PDFs, images, and spreadsheets with simple, reliable online tools. ${CONVERTER_TOOLS.length} browser-based converters with no account required.`,
      priority: '1.0',
      links: CONVERTER_TOOLS.filter((t) => t.popular).slice(0, 12).map((t) => ({
        href: `/${t.slug}`,
        label: t.title,
      })),
    },
    {
      path: '/all-tools',
      title: 'All File Converters | Nova Converter',
      description: `Browse all ${CONVERTER_TOOLS.length} free browser-based converters across PDF, documents, images, spreadsheets, data, and archives.`,
      heading: 'All Conversion Tools',
      body: `${CONVERTER_TOOLS.length} free browser-based converters across ${TOOL_CATEGORIES.filter((c) => !c.comingSoon).length} active categories.`,
      priority: '0.9',
      links: CONVERTER_TOOLS.map((t) => ({ href: `/${t.slug}`, label: t.title })),
    },
    {
      path: '/guides',
      title: 'Conversion Guides | Nova Converter',
      description: `Read ${CONVERSION_GUIDES.length} practical step-by-step guides for converting Word, PDF, images, and CSV data cleanly in your browser.`,
      heading: 'Conversion Guides',
      body: 'Step-by-step instructions covering common document, PDF, image, and data conversion workflows.',
      priority: '0.8',
      links: CONVERSION_GUIDES.map((g) => ({ href: `/guides/${g.slug}`, label: g.title })),
    },
    {
      path: '/about',
      title: 'About Nova Converter | Browser-Based File Conversion',
      description: `Learn how Nova Converter runs ${CONVERTER_TOOLS.length} free file converters directly in your browser without accounts or remote uploads.`,
      heading: 'About Nova Converter',
      body: 'Transparent, zero-account online file conversion tools designed to run directly inside your browser.',
      priority: '0.6',
    },
    {
      path: '/privacy',
      title: 'Privacy & File Handling | Nova Converter',
      description:
        'Learn how Nova Converter processes your files locally in your browser with zero remote uploads and automatic memory cleanup.',
      heading: 'Privacy & File Handling',
      body: 'Files processed by active converters stay inside local browser memory and are never uploaded to remote servers.',
      priority: '0.6',
    },
    {
      path: '/terms',
      title: 'Terms of Service | Nova Converter',
      description:
        'Plain-language terms for using Nova Converter free browser-based file conversion tools responsibly.',
      heading: 'Terms of Service',
      body: 'Free, as-is browser-based file conversion utilities requiring no account or registration.',
      priority: '0.5',
    },
    {
      path: '/contact',
      title: 'Contact & Feedback | Nova Converter',
      description:
        'Support guidance and documentation links for Nova Converter users and site administrators.',
      heading: 'Contact & Feedback',
      body: 'Self-help guides, privacy documentation, and hosting information for Nova Converter.',
      priority: '0.5',
    },
    {
      path: '/hosting',
      title: 'Hosting & Architecture Guide | Nova Converter',
      description:
        'Technical evaluation for deploying Nova Converter on GoogieHost free shared hosting and static CDN platforms.',
      heading: 'Hosting Compatibility & Architecture',
      body: `Static deployment guide for running all ${CONVERTER_TOOLS.length} client-side converters on GoogieHost and Apache hosting.`,
      priority: '0.6',
    },
  ];

  const sitemapUrls: Array<{ loc: string; priority: string }> = [];
  let prerenderCount = 0;

  // 1. Static pages
  for (const page of staticRoutes) {
    const linksHtml = page.links
      ? `<ul>${page.links
          .map((l) => `<li><a href="${escapeHtml(l.href)}">${escapeHtml(l.label)}</a></li>`)
          .join('')}</ul>`
      : '';
    const noscriptHtml = `<main style="max-width:760px;margin:40px auto;padding:0 16px;font-family:sans-serif"><h1>${escapeHtml(
      page.heading
    )}</h1><p>${escapeHtml(page.body)}</p>${linksHtml}</main>`;

    const ldJson: Record<string, unknown> =
      page.path === '/'
        ? {
            '@context': 'https://schema.org',
            '@graph': [
              {
                '@type': 'Organization',
                name: 'Nova Converter',
                ...(HAS_REAL_ORIGIN ? { url: rawSiteUrl, logo: `${rawSiteUrl}/favicon.svg` } : {}),
              },
              {
                '@type': 'WebSite',
                name: 'Nova Converter',
                ...(HAS_REAL_ORIGIN ? { url: rawSiteUrl } : {}),
                description: page.description,
              },
              {
                '@type': 'WebApplication',
                name: 'Nova Converter',
                ...(HAS_REAL_ORIGIN ? { url: rawSiteUrl } : {}),
                applicationCategory: 'UtilitiesApplication',
                operatingSystem: 'All',
                description: page.description,
                offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
              },
            ],
          }
        : {
            '@context': 'https://schema.org',
            '@graph': [
              {
                '@type': 'BreadcrumbList',
                itemListElement: [
                  {
                    '@type': 'ListItem',
                    position: 1,
                    name: 'Home',
                    ...(HAS_REAL_ORIGIN ? { item: `${rawSiteUrl}/` } : {}),
                  },
                  {
                    '@type': 'ListItem',
                    position: 2,
                    name: page.heading,
                    ...(HAS_REAL_ORIGIN ? { item: `${rawSiteUrl}${page.path}` } : {}),
                  },
                ],
              },
            ],
          };

    writeRouteHtml(
      page.path,
      buildPageHtml(baseTemplate, {
        path: page.path,
        title: page.title,
        description: page.description,
        ldJson,
        noscriptHtml,
      })
    );
    sitemapUrls.push({ loc: `${SITEMAP_ORIGIN}${page.path}`, priority: page.priority });
    prerenderCount++;
  }

  // 2. Converter tool pages
  for (const tool of CONVERTER_TOOLS) {
    const toolPath = `/${tool.slug}`;
    const cat = CATEGORY_BY_ID.get(tool.category);
    const crumbs: Array<Record<string, unknown>> = [
      {
        '@type': 'ListItem',
        position: 1,
        name: 'Home',
        ...(HAS_REAL_ORIGIN ? { item: `${rawSiteUrl}/` } : {}),
      },
    ];
    if (cat) {
      crumbs.push({
        '@type': 'ListItem',
        position: 2,
        name: cat.name,
        ...(HAS_REAL_ORIGIN ? { item: `${rawSiteUrl}/all-tools?category=${cat.id}` } : {}),
      });
    }
    crumbs.push({
      '@type': 'ListItem',
      position: cat ? 3 : 2,
      name: tool.title,
      ...(HAS_REAL_ORIGIN ? { item: `${rawSiteUrl}${toolPath}` } : {}),
    });

    const relatedLinks = tool.relatedSlugs
      .map((s) => TOOL_BY_SLUG.get(s))
      .filter((t): t is NonNullable<typeof t> => Boolean(t))
      .map((t) => `<li><a href="/${escapeHtml(t.slug)}">${escapeHtml(t.title)}</a></li>`)
      .join('');

    const noscriptHtml = `<main style="max-width:760px;margin:40px auto;padding:0 16px;font-family:sans-serif"><nav><a href="/">Home</a> / <a href="/all-tools">All Tools</a> / ${escapeHtml(
      tool.title
    )}</nav><h1>${escapeHtml(tool.title)}</h1><p>${escapeHtml(
      tool.description
    )}</p><p>Supported input: ${escapeHtml(
      tool.acceptExtensions.join(', ').toUpperCase()
    )} · Output: ${escapeHtml(tool.outputLabel)} · Max ${tool.maxFileSizeMB} MB · Local browser processing.</p><h2>How to convert</h2><ol>${tool.instructions
      .map((s) => `<li>${escapeHtml(s)}</li>`)
      .join('')}</ol><h2>Limitations</h2><ul>${tool.limitations
      .map((l) => `<li>${escapeHtml(l)}</li>`)
      .join('')}</ul><h2>Common Questions</h2>${tool.faqs
      .map((f) => `<h3>${escapeHtml(f.question)}</h3><p>${escapeHtml(f.answer)}</p>`)
      .join('')}<h2>Related Converters</h2><ul>${relatedLinks}</ul></main>`;

    const ldJson: Record<string, unknown> = {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'WebApplication',
          name: `${tool.title} – Nova Converter`,
          ...(HAS_REAL_ORIGIN ? { url: `${rawSiteUrl}${toolPath}` } : {}),
          applicationCategory: 'UtilitiesApplication',
          operatingSystem: 'All',
          description: tool.seoDescription,
          offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
        },
        {
          '@type': 'BreadcrumbList',
          itemListElement: crumbs,
        },
      ],
    };

    writeRouteHtml(
      toolPath,
      buildPageHtml(baseTemplate, {
        path: toolPath,
        title: tool.seoTitle,
        description: tool.seoDescription,
        ldJson,
        noscriptHtml,
      })
    );
    sitemapUrls.push({
      loc: `${SITEMAP_ORIGIN}${toolPath}`,
      priority: tool.popular ? '0.9' : '0.7',
    });
    prerenderCount++;
  }

  // 3. Guide pages
  for (const guide of CONVERSION_GUIDES) {
    const guidePath = `/guides/${guide.slug}`;
    const sectionsHtml = guide.sections
      .map(
        (sec) =>
          `<h2>${escapeHtml(sec.heading)}</h2>${sec.body
            .map((p) => `<p>${escapeHtml(p)}</p>`)
            .join('')}${
            sec.bullets
              ? `<ol>${sec.bullets.map((b) => `<li>${escapeHtml(b)}</li>`).join('')}</ol>`
              : ''
          }`
      )
      .join('');

    const noscriptHtml = `<article style="max-width:760px;margin:40px auto;padding:0 16px;font-family:sans-serif"><nav><a href="/">Home</a> / <a href="/guides">Guides</a> / ${escapeHtml(
      guide.title
    )}</nav><h1>${escapeHtml(guide.title)}</h1><p>${escapeHtml(
      guide.summary
    )}</p><p><a href="/${escapeHtml(guide.primaryToolSlug)}">${escapeHtml(
      guide.primaryToolLabel
    )}</a></p>${sectionsHtml}</article>`;

    const ldJson: Record<string, unknown> = {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'TechArticle',
          headline: guide.title,
          description: guide.seoDescription,
          ...(HAS_REAL_ORIGIN ? { url: `${rawSiteUrl}${guidePath}` } : {}),
          publisher: {
            '@type': 'Organization',
            name: 'Nova Converter',
            ...(HAS_REAL_ORIGIN ? { url: rawSiteUrl } : {}),
          },
        },
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            {
              '@type': 'ListItem',
              position: 1,
              name: 'Home',
              ...(HAS_REAL_ORIGIN ? { item: `${rawSiteUrl}/` } : {}),
            },
            {
              '@type': 'ListItem',
              position: 2,
              name: 'Guides',
              ...(HAS_REAL_ORIGIN ? { item: `${rawSiteUrl}/guides` } : {}),
            },
            {
              '@type': 'ListItem',
              position: 3,
              name: guide.title,
              ...(HAS_REAL_ORIGIN ? { item: `${rawSiteUrl}${guidePath}` } : {}),
            },
          ],
        },
      ],
    };

    writeRouteHtml(
      guidePath,
      buildPageHtml(baseTemplate, {
        path: guidePath,
        title: guide.seoTitle,
        description: guide.seoDescription,
        ldJson,
        noscriptHtml,
      })
    );
    sitemapUrls.push({ loc: `${SITEMAP_ORIGIN}${guidePath}`, priority: '0.8' });
    prerenderCount++;
  }

  // 4. Write synchronized sitemap.xml and robots.txt to dist/ and public/
  const sitemapXml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    HAS_REAL_ORIGIN
      ? `<!-- Generated for ${rawSiteUrl} -->`
      : '<!-- Set SITE_URL=https://yourdomain.com before building or replace https://YOUR-DOMAIN-HERE before submitting to Google Search Console. -->',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...sitemapUrls.map(
      (u) =>
        `  <url>\n    <loc>${escapeHtml(u.loc)}</loc>\n    <changefreq>monthly</changefreq>\n    <priority>${u.priority}</priority>\n  </url>`
    ),
    '</urlset>',
    '',
  ].join('\n');

  const robotsTxt = [
    '# Nova Converter robots.txt',
    HAS_REAL_ORIGIN
      ? `# Configured for ${rawSiteUrl}`
      : '# Set SITE_URL=https://yourdomain.com before building or replace https://YOUR-DOMAIN-HERE before submitting to Google Search Console.',
    'User-agent: *',
    'Allow: /',
    '',
    `Sitemap: ${SITEMAP_ORIGIN}/sitemap.xml`,
    '',
  ].join('\n');

  fs.writeFileSync(path.join(DIST_DIR, 'sitemap.xml'), sitemapXml, 'utf8');
  fs.writeFileSync(path.join(PUBLIC_DIR, 'sitemap.xml'), sitemapXml, 'utf8');
  fs.writeFileSync(path.join(DIST_DIR, 'robots.txt'), robotsTxt, 'utf8');
  fs.writeFileSync(path.join(PUBLIC_DIR, 'robots.txt'), robotsTxt, 'utf8');

  console.log(
    `Prerendered ${prerenderCount} static SEO pages and updated sitemap.xml (${sitemapUrls.length} URLs).`
  );
}

main();
