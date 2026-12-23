/**
 * Pure, DOM-free utility helpers for file conversion, validation,
 * formatting, and safe serialization. Unit tested via node:test.
 */

export function formatBytes(bytes: number, decimals = 1): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const k = 1024;
  const dm = Math.max(0, decimals);
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(k)), sizes.length - 1);
  const value = bytes / Math.pow(k, i);
  return `${i === 0 ? Math.round(value) : value.toFixed(dm)} ${sizes[i]}`;
}

export function getFileExtension(filename: string): string {
  const cleaned = filename.trim();
  const lastDot = cleaned.lastIndexOf('.');
  if (lastDot <= 0 || lastDot === cleaned.length - 1) return '';
  return cleaned.slice(lastDot + 1).toLowerCase();
}

export function getBaseName(filename: string): string {
  const cleaned = sanitizePathSegment(filename);
  const lastDot = cleaned.lastIndexOf('.');
  if (lastDot <= 0) return cleaned || 'converted';
  return cleaned.slice(0, lastDot) || 'converted';
}

/**
 * Strips directory components, null bytes, and unsafe filename characters
 * while preserving readable names for downloads.
 */
export function sanitizePathSegment(raw: string): string {
  // Split on both POSIX and Windows separators and take the final segment
  const leaf = raw.replace(/\0/g, '').split(/[\\/]/).pop() ?? 'file';
  const safe = leaf
    .replace(/[<>:"|?*]/g, '_')
    .replace(/^\.+/, '')
    .replace(/\s+/g, ' ')
    .trim();
  return safe.slice(0, 180) || 'file';
}

/**
 * Rejects ZIP entry names that attempt path traversal or absolute paths.
 */
export function isSafeArchiveEntryPath(entryPath: string): boolean {
  if (!entryPath || entryPath.includes('\0')) return false;
  if (entryPath.startsWith('/') || entryPath.startsWith('\\')) return false;
  if (/^[a-zA-Z]:/.test(entryPath)) return false;
  const segments = entryPath.split(/[\\/]/);
  return !segments.some((seg) => seg === '..');
}

export function buildOutputFilename(sourceName: string, newExt: string, suffix = ''): string {
  const base = getBaseName(sourceName);
  const ext = newExt.replace(/^\./, '').toLowerCase();
  const cleanSuffix = suffix ? `-${sanitizePathSegment(suffix)}` : '';
  return `${base}${cleanSuffix}.${ext}`;
}

/**
 * Computes percentage change from original to converted size.
 * Positive means size was reduced; negative means size grew.
 */
export function computeSizeSavingsPercent(sourceBytes: number, outputBytes: number): number {
  if (!Number.isFinite(sourceBytes) || sourceBytes <= 0) return 0;
  return Math.round(((sourceBytes - outputBytes) / sourceBytes) * 100);
}

/**
 * Parses human-friendly PDF page ranges like "1-3, 5, 8-10" into
 * deduplicated, sorted 1-based page numbers constrained to [1, totalPages].
 */
export function parsePageRanges(input: string, totalPages: number): {
  pages: number[];
  error?: string;
} {
  if (totalPages < 1) {
    return { pages: [], error: 'The PDF contains no pages.' };
  }
  const trimmed = input.trim();
  if (!trimmed) {
    return { pages: [], error: `Enter a page range between 1 and ${totalPages} (for example, 1-3, 5).` };
  }

  const pageSet = new Set<number>();
  const parts = trimmed.split(',').map((p) => p.trim()).filter(Boolean);

  for (const part of parts) {
    const rangeMatch = part.match(/^(\d+)\s*-\s*(\d+)$/);
    if (rangeMatch) {
      const start = Number(rangeMatch[1]);
      const end = Number(rangeMatch[2]);
      if (start < 1 || end < 1 || start > totalPages || end > totalPages) {
        return {
          pages: [],
          error: `Page range "${part}" is out of bounds. Valid pages: 1–${totalPages}.`,
        };
      }
      if (start > end) {
        return {
          pages: [],
          error: `Invalid range "${part}": start page must be less than or equal to end page.`,
        };
      }
      for (let p = start; p <= end; p++) {
        pageSet.add(p);
      }
    } else if (/^\d+$/.test(part)) {
      const page = Number(part);
      if (page < 1 || page > totalPages) {
        return {
          pages: [],
          error: `Page ${page} is out of bounds. Valid pages: 1–${totalPages}.`,
        };
      }
      pageSet.add(page);
    } else {
      return {
        pages: [],
        error: `Could not parse "${part}". Use numbers and hyphens like "1-3, 5".`,
      };
    }
  }

  const pages = Array.from(pageSet).sort((a, b) => a - b);
  return { pages };
}

/**
 * RFC-4180 CSV parser supporting quoted fields, escaped quotes, and custom delimiters.
 */
export function parseCsv(content: string, delimiter?: string): string[][] {
  const normalized = content.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  if (!normalized.trim()) return [];

  const detectedDelimiter = delimiter && delimiter !== 'auto'
    ? delimiter
    : detectCsvDelimiter(normalized);

  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < normalized.length; i++) {
    const ch = normalized[i];
    const next = normalized[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === detectedDelimiter) {
      row.push(cell);
      cell = '';
    } else if (ch === '\n') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }

  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }

  return rows.filter((r) => !(r.length === 1 && r[0] === ''));
}

export function detectCsvDelimiter(sample: string): string {
  const firstLine = sample.split('\n')[0] ?? '';
  const candidates = [',', ';', '\t', '|'];
  let best = ',';
  let bestCount = -1;
  for (const delim of candidates) {
    const count = firstLine.split(delim).length - 1;
    if (count > bestCount) {
      bestCount = count;
      best = delim;
    }
  }
  return best;
}

export function stringifyCsvRow(cells: unknown[], delimiter = ','): string {
  return cells
    .map((val) => {
      const str = val === null || val === undefined ? '' : String(val);
      const needsQuote = str.includes(delimiter) || str.includes('"') || str.includes('\n') || str.includes('\r');
      if (needsQuote) {
        return `"${str.replace(/"/g, '""')}"`;
      }
      return str;
    })
    .join(delimiter);
}

/**
 * Converts a JSON array of objects (or single object) to tabular rows.
 */
export function jsonToTableRows(data: unknown): { headers: string[]; rows: string[][] } {
  const list = Array.isArray(data) ? data : [data];
  if (list.length === 0) return { headers: [], rows: [] };

  const flatten = (obj: unknown, prefix = ''): Record<string, string> => {
    if (obj === null || obj === undefined) return { [prefix || 'value']: '' };
    if (typeof obj !== 'object' || Array.isArray(obj)) {
      const value = Array.isArray(obj) ? JSON.stringify(obj) : String(obj);
      return { [prefix || 'value']: value };
    }
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
      const key = prefix ? `${prefix}.${k}` : k;
      if (v !== null && typeof v === 'object' && !Array.isArray(v)) {
        Object.assign(out, flatten(v, key));
      } else {
        out[key] = v === null || v === undefined ? '' : Array.isArray(v) ? JSON.stringify(v) : String(v);
      }
    }
    return out;
  };

  const flattened = list.map((item) => flatten(item));
  const headerSet = new Set<string>();
  for (const row of flattened) {
    Object.keys(row).forEach((k) => headerSet.add(k));
  }
  const headers = Array.from(headerSet);
  const rows = flattened.map((row) => headers.map((h) => row[h] ?? ''));
  return { headers, rows };
}

/**
 * Clean JSON-to-YAML serializer supporting nested objects, arrays,
 * multiline strings, booleans, numbers, and null values.
 */
export function jsonToYaml(value: unknown, indent = 0): string {
  const pad = '  '.repeat(indent);

  if (value === null || value === undefined) return 'null';
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  if (typeof value === 'number') return Number.isFinite(value) ? String(value) : 'null';

  if (typeof value === 'string') {
    if (value.includes('\n')) {
      const lines = value.split('\n').map((l) => `${pad}  ${l}`);
      return `|\n${lines.join('\n')}`;
    }
    const needsQuotes =
      value === '' ||
      /^[\s\-?:,[\]{}#&*!|>'"%@`]/.test(value) ||
      /:\s/.test(value) ||
      /\s$/.test(value) ||
      /^(true|false|null|yes|no|on|off|~)$/i.test(value) ||
      /^-?\d+(\.\d+)?$/.test(value);
    if (needsQuotes) {
      return JSON.stringify(value);
    }
    return value;
  }

  if (Array.isArray(value)) {
    if (value.length === 0) return '[]';
    return value
      .map((item) => {
        if (item !== null && typeof item === 'object') {
          const nested = jsonToYaml(item, indent + 1);
          if (Array.isArray(item) && item.length === 0) return `${pad}- []`;
          if (!Array.isArray(item) && Object.keys(item).length === 0) return `${pad}- {}`;
          const trimmedFirst = nested.trimStart();
          return `${pad}- ${trimmedFirst}`;
        }
        return `${pad}- ${jsonToYaml(item, indent + 1)}`;
      })
      .join('\n');
  }

  if (typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>);
    if (entries.length === 0) return '{}';
    return entries
      .map(([key, val]) => {
        const safeKey = /^[a-zA-Z_][a-zA-Z0-9_-]*$/.test(key) ? key : JSON.stringify(key);
        if (val !== null && typeof val === 'object') {
          const isEmptyArr = Array.isArray(val) && val.length === 0;
          const isEmptyObj = !Array.isArray(val) && Object.keys(val).length === 0;
          if (isEmptyArr) return `${pad}${safeKey}: []`;
          if (isEmptyObj) return `${pad}${safeKey}: {}`;
          return `${pad}${safeKey}:\n${jsonToYaml(val, indent + 1)}`;
        }
        return `${pad}${safeKey}: ${jsonToYaml(val, indent + 1)}`;
      })
      .join('\n');
  }

  return String(value);
}

/**
 * Validates file extension and size against a tool's constraints.
 */
export function validateFileInput(
  file: { name: string; size: number },
  acceptExtensions: string[],
  maxFileSizeMB: number
): string | null {
  const maxBytes = maxFileSizeMB * 1024 * 1024;
  if (file.size === 0) {
    return `"${file.name}" is empty (0 bytes). Please choose a valid file.`;
  }
  if (file.size > maxBytes) {
    return `"${file.name}" (${formatBytes(file.size)}) exceeds the ${maxFileSizeMB} MB browser processing limit.`;
  }
  if (acceptExtensions.length === 0 || acceptExtensions.includes('*')) {
    return null;
  }
  const ext = getFileExtension(file.name);
  if (!ext || !acceptExtensions.includes(ext)) {
    const expected = acceptExtensions.map((e) => `.${e.toUpperCase()}`).join(', ');
    return `"${file.name}" is not a supported format. Expected: ${expected}.`;
  }
  return null;
}

/**
 * Ranks converter tools against a user search query.
 */
export function filterAndRankTools<
  T extends { title: string; slug: string; inputLabel: string; outputLabel: string; description: string; keywords: string[]; category: string; popular?: boolean }
>(tools: T[], query: string, category?: string): T[] {
  const normalizedCat = category && category !== 'all' ? category : undefined;
  const scoped = normalizedCat ? tools.filter((t) => t.category === normalizedCat) : tools;
  const q = query.trim().toLowerCase();
  if (!q) return scoped;

  const tokens = q.split(/\s+/).filter(Boolean);

  const scored: Array<{ tool: T; score: number }> = [];
  for (const tool of scoped) {
    const titleLower = tool.title.toLowerCase();
    const slugLower = tool.slug.toLowerCase();
    const haystack = [
      titleLower,
      slugLower,
      tool.inputLabel.toLowerCase(),
      tool.outputLabel.toLowerCase(),
      tool.description.toLowerCase(),
      ...tool.keywords.map((k) => k.toLowerCase()),
    ].join(' ');

    const matchesAll = tokens.every((tok) => haystack.includes(tok));
    if (!matchesAll) continue;

    let score = 0;
    if (titleLower === q) score += 100;
    else if (titleLower.startsWith(q)) score += 60;
    else if (titleLower.includes(q)) score += 40;
    if (slugLower.includes(q.replace(/\s+/g, '-'))) score += 30;
    if (tool.popular) score += 5;

    scored.push({ tool, score });
  }

  return scored.sort((a, b) => b.score - a.score).map((s) => s.tool);
}

/**
 * Safe HTML escaping helper for standalone exported HTML files.
 */
export function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Removes executable tags and inline event handler attributes from SVG strings
 * before rasterizing onto a canvas.
 */
export function sanitizeSvgMarkup(svg: string): string {
  return svg
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, '')
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/(href|xlink:href)\s*=\s*["']\s*javascript:[^"']*["']/gi, '');
}

/**
 * Computes target image dimensions while optionally preserving aspect ratio.
 */
export function computeResizeDimensions(
  srcW: number,
  srcH: number,
  targetW: number,
  targetH: number,
  keepAspect: boolean
): { width: number; height: number } {
  const safeW = Math.max(1, Math.round(srcW));
  const safeH = Math.max(1, Math.round(srcH));
  const reqW = Number.isFinite(targetW) && targetW > 0 ? Math.round(targetW) : 0;
  const reqH = Number.isFinite(targetH) && targetH > 0 ? Math.round(targetH) : 0;

  if (!reqW && !reqH) return { width: safeW, height: safeH };
  if (!keepAspect) {
    return {
      width: Math.min(8192, Math.max(1, reqW || safeW)),
      height: Math.min(8192, Math.max(1, reqH || safeH)),
    };
  }
  if (reqW && !reqH) {
    return {
      width: Math.min(8192, reqW),
      height: Math.min(8192, Math.max(1, Math.round((safeH * reqW) / safeW))),
    };
  }
  if (!reqW && reqH) {
    return {
      width: Math.min(8192, Math.max(1, Math.round((safeW * reqH) / safeH))),
      height: Math.min(8192, reqH),
    };
  }
  const ratio = Math.min(reqW / safeW, reqH / safeH);
  return {
    width: Math.min(8192, Math.max(1, Math.round(safeW * ratio))),
    height: Math.min(8192, Math.max(1, Math.round(safeH * ratio))),
  };
}

/**
 * Parses an ordered PDF page sequence like "3, 1, 2, 4" preserving exact user order.
 * Rejects out-of-range page numbers and malformed tokens.
 */
export function parseOrderedPageSequence(input: string, totalPages: number): {
  pages: number[];
  error?: string;
} {
  if (totalPages < 1) return { pages: [], error: 'The PDF contains no pages.' };
  const trimmed = input.trim();
  if (!trimmed) {
    return {
      pages: [],
      error: `Enter the desired page order using numbers 1–${totalPages} (for example, 3, 1, 2).`,
    };
  }
  const pages: number[] = [];
  const parts = trimmed.split(',').map((p) => p.trim()).filter(Boolean);
  for (const part of parts) {
    const rangeMatch = part.match(/^(\d+)\s*-\s*(\d+)$/);
    if (rangeMatch) {
      const a = Number(rangeMatch[1]);
      const b = Number(rangeMatch[2]);
      if (a < 1 || b < 1 || a > totalPages || b > totalPages) {
        return { pages: [], error: `Range "${part}" is out of bounds (1–${totalPages}).` };
      }
      const step = a <= b ? 1 : -1;
      for (let p = a; step > 0 ? p <= b : p >= b; p += step) {
        pages.push(p);
      }
    } else if (/^\d+$/.test(part)) {
      const n = Number(part);
      if (n < 1 || n > totalPages) {
        return { pages: [], error: `Page ${n} is out of bounds (1–${totalPages}).` };
      }
      pages.push(n);
    } else {
      return { pages: [], error: `Invalid page token "${part}". Use numbers separated by commas.` };
    }
  }
  if (pages.length === 0) {
    return { pages: [], error: 'Specify at least one valid page number.' };
  }
  return { pages };
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function sanitizeXmlTagName(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_.-]/g, '_');
  if (!cleaned || /^[0-9.-]/.test(cleaned)) return `item_${cleaned || 'node'}`;
  return cleaned;
}

/**
 * Pure JSON-to-XML serializer with clean indentation and safe XML escaping.
 */
export function jsonToXml(value: unknown, rootName = 'root', indent = 0): string {
  const tag = sanitizeXmlTagName(rootName);
  const pad = '  '.repeat(indent);

  if (value === null || value === undefined) {
    return `${pad}<${tag} />`;
  }
  if (typeof value !== 'object') {
    return `${pad}<${tag}>${escapeXml(String(value))}</${tag}>`;
  }
  if (Array.isArray(value)) {
    if (value.length === 0) return `${pad}<${tag} />`;
    const inner = value.map((item) => jsonToXml(item, 'item', indent + 1)).join('\n');
    return `${pad}<${tag}>\n${inner}\n${pad}</${tag}>`;
  }
  const entries = Object.entries(value as Record<string, unknown>);
  if (entries.length === 0) return `${pad}<${tag} />`;
  const inner = entries
    .map(([k, v]) => {
      if (Array.isArray(v)) {
        return v.map((item) => jsonToXml(item, k, indent + 1)).join('\n');
      }
      return jsonToXml(v, k, indent + 1);
    })
    .join('\n');
  return `${pad}<${tag}>\n${inner}\n${pad}</${tag}>`;
}

