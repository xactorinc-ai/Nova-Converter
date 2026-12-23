import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildOutputFilename,
  computeResizeDimensions,
  computeSizeSavingsPercent,
  filterAndRankTools,
  formatBytes,
  getBaseName,
  getFileExtension,
  isSafeArchiveEntryPath,
  jsonToTableRows,
  jsonToXml,
  jsonToYaml,
  parseCsv,
  parseOrderedPageSequence,
  parsePageRanges,
  sanitizePathSegment,
  sanitizeSvgMarkup,
  stringifyCsvRow,
  validateFileInput,
} from './conversionUtils';
import { CONVERSION_GUIDES } from '../data/guides';
import { CONVERTER_TOOLS, TOOL_BY_SLUG } from '../data/tools';

test('formatBytes formats sizes cleanly', () => {
  assert.equal(formatBytes(0), '0 B');
  assert.equal(formatBytes(512), '512 B');
  assert.equal(formatBytes(1024), '1.0 KB');
  assert.equal(formatBytes(1024 * 1024 * 2.5), '2.5 MB');
});

test('filename helpers extract extension and sanitize unsafe paths', () => {
  assert.equal(getFileExtension('Report.Final.PDF'), 'pdf');
  assert.equal(getFileExtension('noext'), '');
  assert.equal(getBaseName('../../secret/report.v2.pdf'), 'report.v2');
  assert.equal(sanitizePathSegment('C:\\Users\\test\\bad<name>.txt'), 'bad_name_.txt');
  assert.equal(buildOutputFilename('photo.PNG', 'webp'), 'photo.webp');
  assert.equal(buildOutputFilename('doc.pdf', 'pdf', 'extracted'), 'doc-extracted.pdf');
});

test('isSafeArchiveEntryPath blocks path traversal and absolute paths', () => {
  assert.equal(isSafeArchiveEntryPath('docs/readme.txt'), true);
  assert.equal(isSafeArchiveEntryPath('image.png'), true);
  assert.equal(isSafeArchiveEntryPath('../etc/passwd'), false);
  assert.equal(isSafeArchiveEntryPath('folder/../../evil.sh'), false);
  assert.equal(isSafeArchiveEntryPath('/etc/shadow'), false);
  assert.equal(isSafeArchiveEntryPath('C:\\Windows\\System32\\cmd.exe'), false);
});

test('computeSizeSavingsPercent reports real positive and negative changes', () => {
  assert.equal(computeSizeSavingsPercent(1000, 400), 60);
  assert.equal(computeSizeSavingsPercent(1000, 1200), -20);
  assert.equal(computeSizeSavingsPercent(0, 500), 0);
});

test('parsePageRanges parses, deduplicates, sorts, and rejects out-of-range input', () => {
  assert.deepEqual(parsePageRanges('3, 1-2, 5, 2', 6), { pages: [1, 2, 3, 5] });
  assert.ok(parsePageRanges('1-10', 5).error);
  assert.ok(parsePageRanges('4-2', 5).error);
  assert.ok(parsePageRanges('abc', 5).error);
  assert.ok(parsePageRanges('', 5).error);
});

test('CSV parser handles quoted commas, escaped quotes, and semicolon detection', () => {
  const csv = 'name,note,amount\n"Alice, A.","Said ""hi""",42.5\nBob,Simple,10\n';
  assert.deepEqual(parseCsv(csv, 'auto'), [
    ['name', 'note', 'amount'],
    ['Alice, A.', 'Said "hi"', '42.5'],
    ['Bob', 'Simple', '10'],
  ]);

  const euro = 'city;country\nBerlin;Germany\nParis;France';
  assert.deepEqual(parseCsv(euro, 'auto'), [
    ['city', 'country'],
    ['Berlin', 'Germany'],
    ['Paris', 'France'],
  ]);

  assert.equal(stringifyCsvRow(['a,b', 'c"d', 12], ','), '"a,b","c""d",12');
});

test('jsonToTableRows flattens nested objects consistently', () => {
  const { headers, rows } = jsonToTableRows([
    { id: 1, user: { name: 'Mia', role: 'Admin' } },
    { id: 2, user: { name: 'Leo' }, active: true },
  ]);
  assert.deepEqual(headers, ['id', 'user.name', 'user.role', 'active']);
  assert.deepEqual(rows, [
    ['1', 'Mia', 'Admin', ''],
    ['2', 'Leo', '', 'true'],
  ]);
});

test('jsonToYaml serializes nested structures and quotes special strings', () => {
  const yaml = jsonToYaml({
    name: 'Nova',
    enabled: true,
    note: 'true',
    tags: ['pdf', 'webp'],
    meta: { version: 1 },
  });
  assert.ok(yaml.includes('name: Nova'));
  assert.ok(yaml.includes('enabled: true'));
  assert.ok(yaml.includes('note: "true"'));
  assert.ok(yaml.includes('- pdf'));
  assert.ok(yaml.includes('  version: 1'));
});

test('validateFileInput rejects empty, oversized, and wrong extension files', () => {
  assert.ok(validateFileInput({ name: 'empty.pdf', size: 0 }, ['pdf'], 10));
  assert.ok(validateFileInput({ name: 'huge.pdf', size: 11 * 1024 * 1024 }, ['pdf'], 10));
  assert.ok(validateFileInput({ name: 'pic.exe', size: 1024 }, ['png', 'jpg'], 10));
  assert.equal(validateFileInput({ name: 'valid.PNG', size: 2048 }, ['png', 'jpg'], 10), null);
  assert.equal(validateFileInput({ name: 'anything.bin', size: 512 }, ['*'], 10), null);
});

test('sanitizeSvgMarkup strips scripts, foreignObject, and inline handlers', () => {
  const dirty = '<svg onload="alert(1)"><script>evil()</script><foreignObject>bad</foreignObject><circle r="5"/></svg>';
  const clean = sanitizeSvgMarkup(dirty);
  assert.equal(clean.includes('<script'), false);
  assert.equal(clean.includes('onload='), false);
  assert.equal(clean.includes('foreignObject'), false);
  assert.equal(clean.includes('<circle r="5"/>'), true);
});

test('filterAndRankTools ranks exact matches first and respects category scope', () => {
  const webp = filterAndRankTools(CONVERTER_TOOLS, 'webp');
  assert.ok(webp.length >= 4);
  assert.ok(webp.some((t) => t.slug === 'png-to-webp'));

  const onlyPdf = filterAndRankTools(CONVERTER_TOOLS, 'jpg', 'pdf');
  assert.ok(onlyPdf.every((t) => t.category === 'pdf'));
  assert.ok(onlyPdf.some((t) => t.slug === 'pdf-to-jpg'));
});

test('computeResizeDimensions preserves aspect ratio and clamps limits', () => {
  assert.deepEqual(computeResizeDimensions(1000, 500, 500, 0, true), { width: 500, height: 250 });
  assert.deepEqual(computeResizeDimensions(1000, 500, 0, 200, true), { width: 400, height: 200 });
  assert.deepEqual(computeResizeDimensions(1000, 500, 400, 400, true), { width: 400, height: 200 });
  assert.deepEqual(computeResizeDimensions(1000, 500, 300, 300, false), { width: 300, height: 300 });
  assert.deepEqual(computeResizeDimensions(800, 600, 0, 0, true), { width: 800, height: 600 });
});

test('parseOrderedPageSequence keeps user order including reverse ranges', () => {
  assert.deepEqual(parseOrderedPageSequence('3, 1, 2', 4), { pages: [3, 1, 2] });
  assert.deepEqual(parseOrderedPageSequence('4-2, 1', 4), { pages: [4, 3, 2, 1] });
  assert.ok(parseOrderedPageSequence('5', 4).error);
  assert.ok(parseOrderedPageSequence('1, foo', 4).error);
  assert.ok(parseOrderedPageSequence('', 4).error);
});

test('jsonToXml escapes special XML characters and sanitizes invalid tag names', () => {
  const xml = jsonToXml({ title: 'A & B <test>', '1st': 'val', tags: ['one', 'two'] }, 'doc');
  assert.ok(xml.startsWith('<doc>'));
  assert.ok(xml.includes('<title>A &amp; B &lt;test&gt;</title>'));
  assert.ok(xml.includes('<item_1st>val</item_1st>'));
  assert.ok(xml.includes('<tags>one</tags>'));
  assert.ok(xml.includes('<tags>two</tags>'));
  assert.ok(xml.endsWith('</doc>'));
});

test('catalog and guides have unique SEO metadata and valid internal links', () => {
  assert.equal(CONVERTER_TOOLS.length, 46);
  assert.equal(CONVERSION_GUIDES.length, 5);

  const slugs = new Set<string>();
  const titles = new Set<string>();
  const descriptions = new Set<string>();

  for (const tool of CONVERTER_TOOLS) {
    assert.equal(slugs.has(tool.slug), false, `Duplicate slug: ${tool.slug}`);
    assert.equal(titles.has(tool.seoTitle), false, `Duplicate seoTitle: ${tool.seoTitle}`);
    assert.equal(descriptions.has(tool.seoDescription), false, `Duplicate seoDescription: ${tool.seoDescription}`);
    assert.ok(tool.seoTitle.length <= 65, `seoTitle too long on "${tool.slug}": ${tool.seoTitle.length}`);
    assert.ok(
      tool.seoDescription.length >= 90 && tool.seoDescription.length <= 165,
      `seoDescription length out of bounds on "${tool.slug}": ${tool.seoDescription.length}`
    );
    slugs.add(tool.slug);
    titles.add(tool.seoTitle);
    descriptions.add(tool.seoDescription);

    for (const rel of tool.relatedSlugs) {
      assert.ok(TOOL_BY_SLUG.has(rel), `Broken relatedSlug "${rel}" on tool "${tool.slug}"`);
    }
  }

  const guideSlugs = new Set<string>();
  for (const guide of CONVERSION_GUIDES) {
    assert.equal(guideSlugs.has(guide.slug), false, `Duplicate guide slug: ${guide.slug}`);
    guideSlugs.add(guide.slug);
    assert.ok(
      TOOL_BY_SLUG.has(guide.primaryToolSlug),
      `Broken primaryToolSlug "${guide.primaryToolSlug}" on guide "${guide.slug}"`
    );
    for (const rel of guide.relatedToolSlugs) {
      assert.ok(
        TOOL_BY_SLUG.has(rel),
        `Broken relatedToolSlug "${rel}" on guide "${guide.slug}"`
      );
    }
  }
});
