import { CATEGORY_BY_ID, TOOL_BY_SLUG } from '../data/tools';
import { GUIDE_BY_SLUG } from '../data/guides';
import type { RouteMatch, ToolCategoryId } from '../types/converter';

export function parseRoute(pathname: string, search = ''): RouteMatch {
  const cleanPath = pathname.replace(/\/+$/, '') || '/';
  if (cleanPath === '/' || cleanPath === '/index.html') {
    return { type: 'home' };
  }
  if (cleanPath === '/tools' || cleanPath === '/all-tools') {
    const params = new URLSearchParams(search);
    const cat = params.get('category');
    if (cat && CATEGORY_BY_ID.has(cat)) {
      return { type: 'all-tools', category: cat as ToolCategoryId };
    }
    return { type: 'all-tools' };
  }
  if (cleanPath === '/guides') {
    return { type: 'guides' };
  }
  if (cleanPath.startsWith('/guides/')) {
    const slug = cleanPath.replace('/guides/', '').toLowerCase();
    if (GUIDE_BY_SLUG.has(slug)) {
      return { type: 'guide', slug };
    }
    return { type: 'not-found', path: cleanPath };
  }
  if (cleanPath === '/privacy') {
    return { type: 'privacy' };
  }
  if (cleanPath === '/about') {
    return { type: 'about' };
  }
  if (cleanPath === '/terms') {
    return { type: 'terms' };
  }
  if (cleanPath === '/contact') {
    return { type: 'contact' };
  }
  if (cleanPath === '/hosting') {
    return { type: 'hosting' };
  }

  const slug = cleanPath.replace(/^\//, '').toLowerCase();
  if (TOOL_BY_SLUG.has(slug)) {
    return { type: 'tool', slug };
  }

  return { type: 'not-found', path: cleanPath };
}

export function getToolHref(slug: string): string {
  return `/${slug}`;
}

export function getGuideHref(slug: string): string {
  return `/guides/${slug}`;
}

export function buildBreadcrumbLdJson(
  items: Array<{ name: string; path: string }>
): Record<string, unknown> {
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  return {
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: item.name,
      item: `${origin}${item.path}`,
    })),
  };
}

export function updateSeoMeta(options: {
  title: string;
  description: string;
  path: string;
  ldJson?: Record<string, unknown>;
}): void {
  document.title = options.title;

  const setMeta = (selector: string, attr: 'content' | 'href', value: string) => {
    const el = document.querySelector(selector);
    if (el) el.setAttribute(attr, value);
  };

  setMeta('meta[name="description"]', 'content', options.description);
  setMeta('meta[property="og:title"]', 'content', options.title);
  setMeta('meta[property="og:description"]', 'content', options.description);
  setMeta('meta[name="twitter:title"]', 'content', options.title);
  setMeta('meta[name="twitter:description"]', 'content', options.description);

  const canonicalUrl = `${window.location.origin}${options.path}`;
  let canonical = document.querySelector('link[rel="canonical"]');
  if (!canonical) {
    canonical = document.createElement('link');
    canonical.setAttribute('rel', 'canonical');
    document.head.appendChild(canonical);
  }
  canonical.setAttribute('href', canonicalUrl);

  let ogUrl = document.querySelector('meta[property="og:url"]');
  if (!ogUrl) {
    ogUrl = document.createElement('meta');
    ogUrl.setAttribute('property', 'og:url');
    document.head.appendChild(ogUrl);
  }
  ogUrl.setAttribute('content', canonicalUrl);

  if (options.ldJson) {
    const ldEl = document.getElementById('nova-ld-json');
    if (ldEl) {
      ldEl.textContent = JSON.stringify(options.ldJson);
    }
  }
}
