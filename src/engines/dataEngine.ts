import {
  buildOutputFilename,
  escapeHtml,
  isSafeArchiveEntryPath,
  jsonToTableRows,
  jsonToXml,
  jsonToYaml,
  parseCsv,
  sanitizePathSegment,
  stringifyCsvRow,
} from '../lib/conversionUtils';
import type { ConversionResult, ConvertedOutput } from '../types/converter';

function makeOutput(blob: Blob, filename: string, mimeType: string, note?: string): ConvertedOutput {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    filename,
    mimeType,
    sizeBytes: blob.size,
    blob,
    url: URL.createObjectURL(blob),
    note,
  };
}

function renderTextToPdfDoc(
  jsPDFCtor: typeof import('jspdf').jsPDF,
  text: string,
  pageSize: 'a4' | 'letter',
  fontSize: number,
  monospace: boolean
) {
  const pdf = new jsPDFCtor({ unit: 'pt', format: pageSize, orientation: 'portrait' });
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const margin = 48;
  const maxWidth = pageWidth - margin * 2;
  const lineHeight = fontSize * 1.48;

  pdf.setFont(monospace ? 'courier' : 'helvetica', 'normal');
  pdf.setFontSize(fontSize);

  const lines = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
  let y = margin;

  for (const rawLine of lines) {
    if (!rawLine.trim()) {
      y += lineHeight * 0.6;
      if (y > pageHeight - margin) {
        pdf.addPage();
        y = margin;
      }
      continue;
    }
    const wrapped = pdf.splitTextToSize(rawLine, maxWidth) as string[];
    for (const seg of wrapped) {
      if (y > pageHeight - margin) {
        pdf.addPage();
        y = margin;
      }
      pdf.text(seg, margin, y);
      y += lineHeight;
    }
  }
  return pdf;
}

/** CSV -> Excel (.xlsx) */
export async function convertCsvToExcel(
  file: File,
  options: Record<string, string | number | boolean>,
  onProgress: (pct: number, label: string) => void
): Promise<ConversionResult> {
  const start = performance.now();
  onProgress(20, 'Parsing CSV rows…');
  const text = await file.text();
  const delim = String(options.delimiter || 'auto');
  const rows = parseCsv(text, delim);
  if (rows.length === 0) {
    throw new Error('The CSV file appears to be empty or contains no readable rows.');
  }

  onProgress(60, 'Building Excel workbook…');
  const XLSX = await import('xlsx');
  const sheet = XLSX.utils.aoa_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  const rawSheetName = String(options.sheetName || 'Sheet1').replace(/[\\/?*[\]:]/g, '').trim();
  const sheetName = rawSheetName.slice(0, 31) || 'Sheet1';
  XLSX.utils.book_append_sheet(workbook, sheet, sheetName);

  const arrayBuffer = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
  const blob = new Blob([arrayBuffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const filename = buildOutputFilename(file.name, 'xlsx');

  onProgress(100, 'Done');
  return {
    outputs: [makeOutput(blob, filename, blob.type, `${rows.length} rows`)],
    summary: `Converted ${rows.length} CSV rows into Excel workbook "${filename}" (sheet: ${sheetName}).`,
    sourceSizeBytes: file.size,
    outputSizeBytes: blob.size,
    durationMs: Math.round(performance.now() - start),
    previewRows: rows.slice(0, 6).map((r) => r.slice(0, 6)),
  };
}

/** Excel -> CSV */
export async function convertExcelToCsv(
  file: File,
  options: Record<string, string | number | boolean>,
  onProgress: (pct: number, label: string) => void
): Promise<ConversionResult> {
  const start = performance.now();
  onProgress(25, 'Reading Excel workbook…');
  const XLSX = await import('xlsx');
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  if (workbook.SheetNames.length === 0) {
    throw new Error('The workbook contains no worksheets.');
  }

  const sheetIdx = Math.min(
    workbook.SheetNames.length - 1,
    Math.max(0, (Number(options.sheetIndex) || 1) - 1)
  );
  const sheetName = workbook.SheetNames[sheetIdx];
  const sheet = workbook.Sheets[sheetName];
  const delimiter = String(options.delimiter || ',');

  onProgress(65, `Exporting "${sheetName}"…`);
  const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: '' });
  const csvContent = '\uFEFF' + rows.map((row) => stringifyCsvRow(row, delimiter)).join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8' });
  const filename = buildOutputFilename(file.name, delimiter === '\t' ? 'tsv' : 'csv');

  onProgress(100, 'Done');
  return {
    outputs: [makeOutput(blob, filename, 'text/csv', `Sheet: ${sheetName}`)],
    summary: `Exported ${rows.length} rows from "${sheetName}" to ${filename}.`,
    sourceSizeBytes: file.size,
    outputSizeBytes: blob.size,
    durationMs: Math.round(performance.now() - start),
    previewText: csvContent.replace(/^\uFEFF/, '').split('\n').slice(0, 12).join('\n'),
  };
}

/** Excel -> PDF table */
export async function convertExcelToPdf(
  file: File,
  options: Record<string, string | number | boolean>,
  onProgress: (pct: number, label: string) => void
): Promise<ConversionResult> {
  const start = performance.now();
  onProgress(20, 'Reading Excel workbook…');
  const [XLSX, { jsPDF }] = await Promise.all([import('xlsx'), import('jspdf')]);

  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  if (workbook.SheetNames.length === 0) {
    throw new Error('The Excel file contains no worksheets.');
  }

  const sheetIdx = Math.min(
    workbook.SheetNames.length - 1,
    Math.max(0, (Number(options.sheetIndex) || 1) - 1)
  );
  const sheetName = workbook.SheetNames[sheetIdx];
  const sheet = workbook.Sheets[sheetName];
  const rawRows = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: '' });
  if (rawRows.length === 0) {
    throw new Error(`Worksheet "${sheetName}" is empty.`);
  }

  onProgress(60, 'Rendering paginated PDF table…');
  const orientation = String(options.orientation) === 'portrait' ? 'portrait' : 'landscape';
  const pdf = new jsPDF({ unit: 'pt', format: 'a4', orientation });
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const margin = 36;
  const usableWidth = pageWidth - margin * 2;

  const colCount = Math.max(1, Math.min(14, ...rawRows.slice(0, 50).map((r) => r.length)));
  const colWidth = usableWidth / colCount;
  const fontSize = colCount > 8 ? 7.5 : 8.5;
  const rowHeight = 18;

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(12);
  pdf.text(sheetName, margin, margin);
  let y = margin + 20;

  for (let r = 0; r < rawRows.length; r++) {
    const row = rawRows[r] as unknown[];
    if (y + rowHeight > pageHeight - margin) {
      pdf.addPage();
      y = margin;
    }

    const isHeader = r === 0;
    if (isHeader) {
      pdf.setFillColor(241, 245, 249);
      pdf.rect(margin, y, usableWidth, rowHeight, 'F');
      pdf.setFont('helvetica', 'bold');
    } else {
      pdf.setFont('helvetica', 'normal');
    }

    pdf.setDrawColor(226, 232, 240);
    pdf.rect(margin, y, usableWidth, rowHeight, 'S');
    pdf.setFontSize(fontSize);

    for (let c = 0; c < colCount; c++) {
      const cellVal = String(row[c] ?? '');
      const x = margin + c * colWidth;
      const truncated = pdf.splitTextToSize(cellVal, Math.max(10, colWidth - 6))[0] ?? '';
      pdf.text(truncated, x + 3, y + 12);
      if (c > 0) {
        pdf.line(x, y, x, y + rowHeight);
      }
    }
    y += rowHeight;
  }

  const blob = pdf.output('blob');
  const pageCount = pdf.getNumberOfPages();
  const filename = buildOutputFilename(file.name, 'pdf');

  onProgress(100, 'Done');
  return {
    outputs: [makeOutput(blob, filename, 'application/pdf', `${pageCount} page${pageCount === 1 ? '' : 's'}`)],
    summary: `Rendered ${rawRows.length} rows from "${sheetName}" into ${pageCount} PDF page${pageCount === 1 ? '' : 's'}.`,
    sourceSizeBytes: file.size,
    outputSizeBytes: blob.size,
    durationMs: Math.round(performance.now() - start),
    warning:
      rawRows.some((r) => r.length > 14)
        ? 'Sheets wider than 14 columns were capped at the first 14 columns for legibility.'
        : undefined,
    previewRows: rawRows.slice(0, 6).map((r) => r.slice(0, 6).map(String)),
  };
}

/** CSV -> JSON */
export async function convertCsvToJson(
  file: File,
  options: Record<string, string | number | boolean>,
  onProgress: (pct: number, label: string) => void
): Promise<ConversionResult> {
  const start = performance.now();
  onProgress(25, 'Parsing CSV records…');
  const text = await file.text();
  const rows = parseCsv(text, String(options.delimiter || 'auto'));
  if (rows.length < 2) {
    throw new Error('CSV needs a header row and at least one data row to convert to JSON.');
  }

  const headers = rows[0].map((h, i) => h.trim() || `column_${i + 1}`);
  const inferTypes = Boolean(options.inferTypes);
  const pretty = options.pretty !== false;

  const parseValue = (raw: string): string | number | boolean | null => {
    if (!inferTypes) return raw;
    const trimmed = raw.trim();
    if (trimmed === '') return null;
    if (trimmed === 'true') return true;
    if (trimmed === 'false') return false;
    if (/^-?\d+(\.\d+)?$/.test(trimmed)) {
      const n = Number(trimmed);
      if (Number.isFinite(n)) return n;
    }
    return raw;
  };

  onProgress(70, 'Serializing JSON…');
  const objects = rows.slice(1).map((row) => {
    const obj: Record<string, string | number | boolean | null> = {};
    headers.forEach((h, i) => {
      obj[h] = parseValue(row[i] ?? '');
    });
    return obj;
  });

  const jsonString = JSON.stringify(objects, null, pretty ? 2 : 0);
  const blob = new Blob([jsonString], { type: 'application/json;charset=utf-8' });
  const filename = buildOutputFilename(file.name, 'json');

  onProgress(100, 'Done');
  return {
    outputs: [makeOutput(blob, filename, 'application/json', `${objects.length} records`)],
    summary: `Converted ${objects.length} CSV records into ${filename}.`,
    sourceSizeBytes: file.size,
    outputSizeBytes: blob.size,
    durationMs: Math.round(performance.now() - start),
    previewText: jsonString.slice(0, 900),
  };
}

/** JSON -> CSV */
export async function convertJsonToCsv(
  file: File,
  options: Record<string, string | number | boolean>,
  onProgress: (pct: number, label: string) => void
): Promise<ConversionResult> {
  const start = performance.now();
  onProgress(25, 'Validating JSON…');
  const raw = await file.text();
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (err) {
    throw new Error(`Invalid JSON syntax: ${err instanceof Error ? err.message : 'Unable to parse file.'}`);
  }

  const { headers, rows } = jsonToTableRows(parsed);
  if (headers.length === 0) {
    throw new Error('JSON file contains no convertible records.');
  }

  const delimiter = String(options.delimiter || ',');
  const lines = [
    stringifyCsvRow(headers, delimiter),
    ...rows.map((r) => stringifyCsvRow(r, delimiter)),
  ];
  const csvContent = '\uFEFF' + lines.join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8' });
  const filename = buildOutputFilename(file.name, delimiter === '\t' ? 'tsv' : 'csv');

  onProgress(100, 'Done');
  return {
    outputs: [makeOutput(blob, filename, 'text/csv', `${rows.length} rows`)],
    summary: `Flattened ${rows.length} JSON record${rows.length === 1 ? '' : 's'} into ${headers.length} columns.`,
    sourceSizeBytes: file.size,
    outputSizeBytes: blob.size,
    durationMs: Math.round(performance.now() - start),
    previewRows: [headers.slice(0, 6), ...rows.slice(0, 5).map((r) => r.slice(0, 6))],
  };
}

/** Markdown -> HTML */
export async function convertMarkdownToHtml(
  file: File,
  options: Record<string, string | number | boolean>,
  onProgress: (pct: number, label: string) => void
): Promise<ConversionResult> {
  const start = performance.now();
  onProgress(30, 'Compiling Markdown…');
  const { marked } = await import('marked');
  const md = await file.text();
  let rendered = await marked.parse(md);
  // Strip executable script blocks and inline event handlers from output HTML file
  rendered = rendered
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '');

  const standalone = options.standalone !== false;
  const title = escapeHtml(file.name.replace(/\.[^.]+$/, ''));
  const htmlOutput = standalone
    ? `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${title}</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; line-height: 1.65; color: #0f172a; max-width: 760px; margin: 2.5rem auto; padding: 0 1.25rem; }
    h1, h2, h3 { line-height: 1.25; margin-top: 1.75rem; }
    pre { background: #f1f5f9; padding: 1rem; border-radius: 8px; overflow-x: auto; }
    code { font-family: ui-monospace, monospace; background: #f1f5f9; padding: 0.15rem 0.35rem; border-radius: 4px; font-size: 0.9em; }
    pre code { background: transparent; padding: 0; }
    table { border-collapse: collapse; width: 100%; margin: 1.25rem 0; }
    th, td { border: 1px solid #cbd5e1; padding: 0.5rem 0.75rem; text-align: left; }
    th { background: #f8fafc; }
    blockquote { border-left: 3px solid #7c3aed; margin: 1rem 0; padding: 0.25rem 1rem; color: #475569; }
  </style>
</head>
<body>
${rendered}
</body>
</html>`
    : rendered;

  const blob = new Blob([htmlOutput], { type: 'text/html;charset=utf-8' });
  const filename = buildOutputFilename(file.name, 'html');

  onProgress(100, 'Done');
  return {
    outputs: [makeOutput(blob, filename, 'text/html', standalone ? 'Standalone HTML5' : 'HTML fragment')],
    summary: `Compiled Markdown into ${standalone ? 'a standalone HTML5 page' : 'an HTML fragment'}.`,
    sourceSizeBytes: file.size,
    outputSizeBytes: blob.size,
    durationMs: Math.round(performance.now() - start),
    previewText: htmlOutput.slice(0, 900),
  };
}

/** Markdown -> PDF */
export async function convertMarkdownToPdf(
  file: File,
  options: Record<string, string | number | boolean>,
  onProgress: (pct: number, label: string) => void
): Promise<ConversionResult> {
  const start = performance.now();
  onProgress(25, 'Parsing Markdown…');
  const [{ marked }, { jsPDF }] = await Promise.all([import('marked'), import('jspdf')]);
  const md = await file.text();
  const html = await marked.parse(md);
  const parsedDoc = new DOMParser().parseFromString(html, 'text/html');
  parsedDoc.querySelectorAll('script, style').forEach((el) => el.remove());
  const plainText = (parsedDoc.body.textContent || '').replace(/\n{3,}/g, '\n\n').trim();
  if (!plainText) {
    throw new Error('The Markdown file contains no text to export.');
  }

  onProgress(65, 'Rendering PDF…');
  const pageSize = String(options.pageSize) === 'letter' ? 'letter' : 'a4';
  const pdf = renderTextToPdfDoc(jsPDF, plainText, pageSize, 11, false);
  const blob = pdf.output('blob');
  const filename = buildOutputFilename(file.name, 'pdf');

  onProgress(100, 'Done');
  return {
    outputs: [makeOutput(blob, filename, 'application/pdf', `${pdf.getNumberOfPages()} pages`)],
    summary: `Exported Markdown document to ${pdf.getNumberOfPages()}-page PDF.`,
    sourceSizeBytes: file.size,
    outputSizeBytes: blob.size,
    durationMs: Math.round(performance.now() - start),
    previewText: plainText.slice(0, 700),
  };
}

/** TXT -> PDF */
export async function convertTxtToPdf(
  file: File,
  options: Record<string, string | number | boolean>,
  onProgress: (pct: number, label: string) => void
): Promise<ConversionResult> {
  const start = performance.now();
  onProgress(25, 'Reading text file…');
  const text = await file.text();
  if (!text.trim()) {
    throw new Error('The text file is empty.');
  }

  onProgress(65, 'Generating PDF…');
  const { jsPDF } = await import('jspdf');
  const pageSize = String(options.pageSize) === 'letter' ? 'letter' : 'a4';
  const fontSize = Number(options.fontSize) || 11;
  const monospace = Boolean(options.monospace);

  const pdf = renderTextToPdfDoc(jsPDF, text, pageSize, fontSize, monospace);
  const blob = pdf.output('blob');
  const filename = buildOutputFilename(file.name, 'pdf');

  onProgress(100, 'Done');
  return {
    outputs: [makeOutput(blob, filename, 'application/pdf', `${pdf.getNumberOfPages()} pages`)],
    summary: `Converted plain text to a ${pdf.getNumberOfPages()}-page PDF.`,
    sourceSizeBytes: file.size,
    outputSizeBytes: blob.size,
    durationMs: Math.round(performance.now() - start),
    previewText: text.slice(0, 600),
  };
}

/** DOCX -> TXT */
export async function convertDocxToTxt(
  file: File,
  onProgress: (pct: number, label: string) => void
): Promise<ConversionResult> {
  const start = performance.now();
  onProgress(30, 'Extracting text from Word document…');
  const mammoth = await import('mammoth');
  const buffer = await file.arrayBuffer();
  const result = await mammoth.extractRawText({ arrayBuffer: buffer });
  const text = result.value.trim();
  const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
  const filename = buildOutputFilename(file.name, 'txt');

  onProgress(100, 'Done');
  return {
    outputs: [makeOutput(blob, filename, 'text/plain', `${text.length.toLocaleString()} chars`)],
    summary: `Extracted ${text.length.toLocaleString()} characters from "${file.name}".`,
    sourceSizeBytes: file.size,
    outputSizeBytes: blob.size,
    durationMs: Math.round(performance.now() - start),
    previewText: text.slice(0, 800),
  };
}

/** JSON -> YAML */
export async function convertJsonToYaml(
  file: File,
  onProgress: (pct: number, label: string) => void
): Promise<ConversionResult> {
  const start = performance.now();
  onProgress(30, 'Validating JSON…');
  const raw = await file.text();
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (err) {
    throw new Error(`Invalid JSON syntax: ${err instanceof Error ? err.message : 'Unable to parse.'}`);
  }

  onProgress(70, 'Generating YAML…');
  const yaml = jsonToYaml(parsed) + '\n';
  const blob = new Blob([yaml], { type: 'text/yaml;charset=utf-8' });
  const filename = buildOutputFilename(file.name, 'yaml');

  onProgress(100, 'Done');
  return {
    outputs: [makeOutput(blob, filename, 'text/yaml')],
    summary: `Converted JSON file to cleanly formatted YAML.`,
    sourceSizeBytes: file.size,
    outputSizeBytes: blob.size,
    durationMs: Math.round(performance.now() - start),
    previewText: yaml.slice(0, 900),
  };
}

/** JSON Formatter / Validator */
export async function formatJsonFile(
  file: File,
  options: Record<string, string | number | boolean>,
  onProgress: (pct: number, label: string) => void
): Promise<ConversionResult> {
  const start = performance.now();
  onProgress(30, 'Validating JSON syntax…');
  const raw = await file.text();
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (err) {
    throw new Error(`JSON syntax error: ${err instanceof Error ? err.message : 'Invalid JSON.'}`);
  }

  const sortRecursive = (val: unknown): unknown => {
    if (Array.isArray(val)) return val.map(sortRecursive);
    if (val !== null && typeof val === 'object') {
      const sorted: Record<string, unknown> = {};
      for (const k of Object.keys(val as Record<string, unknown>).sort()) {
        sorted[k] = sortRecursive((val as Record<string, unknown>)[k]);
      }
      return sorted;
    }
    return val;
  };

  if (options.sortKeys) {
    parsed = sortRecursive(parsed);
  }

  const mode = String(options.mode || 'pretty2');
  const indent = mode === 'minify' ? 0 : mode === 'pretty4' ? 4 : 2;
  const formatted = JSON.stringify(parsed, null, indent);
  const blob = new Blob([formatted], { type: 'application/json;charset=utf-8' });
  const filename = buildOutputFilename(file.name, 'json', mode === 'minify' ? 'min' : 'formatted');

  onProgress(100, 'Done');
  return {
    outputs: [makeOutput(blob, filename, 'application/json', mode === 'minify' ? 'Minified' : `Indented (${indent}sp)`)],
    summary: `Valid JSON — ${mode === 'minify' ? 'minified' : `formatted with ${indent}-space indentation`}.`,
    sourceSizeBytes: file.size,
    outputSizeBytes: blob.size,
    durationMs: Math.round(performance.now() - start),
    previewText: formatted.slice(0, 900),
  };
}

/** HTML -> Plain Text (inert DOMParser, never executes scripts) */
export async function convertHtmlToText(
  file: File,
  onProgress: (pct: number, label: string) => void
): Promise<ConversionResult> {
  const start = performance.now();
  onProgress(35, 'Parsing HTML safely…');
  const rawHtml = await file.text();
  const doc = new DOMParser().parseFromString(rawHtml, 'text/html');
  doc.querySelectorAll('script, style, noscript, template').forEach((el) => el.remove());

  const text = (doc.body.textContent || '')
    .split('\n')
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter((line, idx, arr) => line.length > 0 || (idx > 0 && arr[idx - 1].length > 0))
    .join('\n')
    .trim();

  const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
  const filename = buildOutputFilename(file.name, 'txt');

  onProgress(100, 'Done');
  return {
    outputs: [makeOutput(blob, filename, 'text/plain', `${text.length.toLocaleString()} chars`)],
    summary: `Safely stripped HTML tags and extracted ${text.length.toLocaleString()} characters.`,
    sourceSizeBytes: file.size,
    outputSizeBytes: blob.size,
    durationMs: Math.round(performance.now() - start),
    previewText: text.slice(0, 900),
  };
}

/** Create ZIP Archive */
export async function createZipArchive(
  files: File[],
  options: Record<string, string | number | boolean>,
  onProgress: (pct: number, label: string) => void
): Promise<ConversionResult> {
  const start = performance.now();
  onProgress(15, 'Preparing ZIP archive…');
  const JSZip = (await import('jszip')).default;
  const zip = new JSZip();

  let sourceTotal = 0;
  const usedNames = new Set<string>();
  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    sourceTotal += file.size;
    let safeName = sanitizePathSegment(file.name);
    let counter = 2;
    while (usedNames.has(safeName)) {
      const dot = safeName.lastIndexOf('.');
      safeName = dot > 0 ? `${safeName.slice(0, dot)}-${counter}${safeName.slice(dot)}` : `${safeName}-${counter}`;
      counter++;
    }
    usedNames.add(safeName);
    zip.file(safeName, file);
  }

  const level = Math.min(9, Math.max(0, Number(options.compressionLevel ?? 6)));
  onProgress(55, `Compressing ${files.length} file${files.length === 1 ? '' : 's'}…`);
  const blob = await zip.generateAsync(
    {
      type: 'blob',
      compression: level === 0 ? 'STORE' : 'DEFLATE',
      compressionOptions: { level },
    },
    (meta) => {
      onProgress(55 + Math.round(meta.percent * 0.4), `Compressing archive (${Math.round(meta.percent)}%)…`);
    }
  );

  const rawArchiveName = sanitizePathSegment(String(options.archiveName || 'nova-archive'));
  const filename = rawArchiveName.toLowerCase().endsWith('.zip') ? rawArchiveName : `${rawArchiveName}.zip`;

  onProgress(100, 'Done');
  return {
    outputs: [makeOutput(blob, filename, 'application/zip', `${files.length} file${files.length === 1 ? '' : 's'}`)],
    summary: `Bundled ${files.length} file${files.length === 1 ? '' : 's'} into ${filename}.`,
    sourceSizeBytes: sourceTotal,
    outputSizeBytes: blob.size,
    durationMs: Math.round(performance.now() - start),
  };
}

/** Safely Extract ZIP Archive (blocks path traversal entries) */
export async function extractZipArchive(
  file: File,
  onProgress: (pct: number, label: string) => void
): Promise<ConversionResult> {
  const start = performance.now();
  onProgress(20, 'Inspecting ZIP contents…');
  const JSZip = (await import('jszip')).default;
  const zip = await JSZip.loadAsync(await file.arrayBuffer());

  const outputs: ConvertedOutput[] = [];
  let totalOutputBytes = 0;
  let skippedUnsafe = 0;
  const entries = Object.values(zip.files).filter((e) => !e.dir);

  const limit = 100;
  const slice = entries.slice(0, limit);

  for (let i = 0; i < slice.length; i++) {
    const entry = slice[i];
    if (!isSafeArchiveEntryPath(entry.name)) {
      skippedUnsafe++;
      continue;
    }
    onProgress(
      25 + Math.round(((i + 1) / Math.max(1, slice.length)) * 70),
      `Extracting ${entry.name}…`
    );
    const blob = await entry.async('blob');
    totalOutputBytes += blob.size;
    const safeFileName = sanitizePathSegment(entry.name);
    outputs.push(makeOutput(blob, safeFileName, blob.type || 'application/octet-stream'));
  }

  if (outputs.length === 0) {
    throw new Error('This ZIP archive contains no safe extractable files.');
  }

  const warnings: string[] = [];
  if (skippedUnsafe > 0) {
    warnings.push(`Blocked ${skippedUnsafe} unsafe archive path(s) attempting directory traversal.`);
  }
  if (entries.length > limit) {
    warnings.push(`Archive contains ${entries.length} files; extracted the first ${limit} to protect browser memory.`);
  }

  onProgress(100, 'Done');
  return {
    outputs,
    summary: `Extracted ${outputs.length} file${outputs.length === 1 ? '' : 's'} from "${file.name}".`,
    sourceSizeBytes: file.size,
    outputSizeBytes: totalOutputBytes,
    durationMs: Math.round(performance.now() - start),
    warning: warnings.length > 0 ? warnings.join(' ') : undefined,
  };
}

/** Plain Text (.txt) -> Word (.docx) */
export async function convertTxtToDocx(
  file: File,
  options: Record<string, string | number | boolean>,
  onProgress: (pct: number, label: string) => void
): Promise<ConversionResult> {
  const start = performance.now();
  onProgress(25, 'Reading text file…');
  const text = await file.text();
  if (!text.trim()) {
    throw new Error('The text file is empty.');
  }

  onProgress(60, 'Assembling Word (.docx) document…');
  const docx = await import('docx');
  const fontSizePt = Number(options.fontSize) || 11;
  const lines = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');

  const children = lines.map(
    (line) =>
      new docx.Paragraph({
        spacing: { after: line.trim() ? 90 : 120 },
        children: [
          new docx.TextRun({
            text: line,
            size: fontSizePt * 2,
            font: 'Calibri',
          }),
        ],
      })
  );

  const doc = new docx.Document({ sections: [{ children }] });
  const blob = await docx.Packer.toBlob(doc);
  const filename = buildOutputFilename(file.name, 'docx');

  onProgress(100, 'Done');
  return {
    outputs: [
      makeOutput(
        blob,
        filename,
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        `${lines.length} lines`
      ),
    ],
    summary: `Converted ${lines.length} lines of plain text into editable Word file "${filename}".`,
    sourceSizeBytes: file.size,
    outputSizeBytes: blob.size,
    durationMs: Math.round(performance.now() - start),
    previewText: text.slice(0, 700),
  };
}

/** HTML -> PDF safely via inert DOMParser */
export async function convertHtmlToPdf(
  file: File,
  options: Record<string, string | number | boolean>,
  onProgress: (pct: number, label: string) => void
): Promise<ConversionResult> {
  const start = performance.now();
  onProgress(25, 'Parsing HTML safely…');
  const rawHtml = await file.text();
  const doc = new DOMParser().parseFromString(rawHtml, 'text/html');
  doc.querySelectorAll('script, style, noscript, template').forEach((el) => el.remove());

  const plainText = (doc.body.textContent || '')
    .split('\n')
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter((line, idx, arr) => line.length > 0 || (idx > 0 && arr[idx - 1].length > 0))
    .join('\n')
    .trim();

  if (!plainText) {
    throw new Error('The HTML file contains no readable text content.');
  }

  onProgress(65, 'Rendering PDF pages…');
  const { jsPDF } = await import('jspdf');
  const pageSize = String(options.pageSize) === 'letter' ? 'letter' : 'a4';
  const pdf = renderTextToPdfDoc(jsPDF, plainText, pageSize, 11, false);
  const blob = pdf.output('blob');
  const filename = buildOutputFilename(file.name, 'pdf');

  onProgress(100, 'Done');
  return {
    outputs: [makeOutput(blob, filename, 'application/pdf', `${pdf.getNumberOfPages()} pages`)],
    summary: `Safely exported HTML text into a ${pdf.getNumberOfPages()}-page PDF document.`,
    sourceSizeBytes: file.size,
    outputSizeBytes: blob.size,
    durationMs: Math.round(performance.now() - start),
    previewText: plainText.slice(0, 700),
  };
}

/** TSV -> CSV */
export async function convertTsvToCsv(
  file: File,
  options: Record<string, string | number | boolean>,
  onProgress: (pct: number, label: string) => void
): Promise<ConversionResult> {
  const start = performance.now();
  onProgress(25, 'Parsing TSV rows…');
  const text = await file.text();
  const rows = parseCsv(text, '\t');
  if (rows.length === 0) {
    throw new Error('The TSV file is empty or contains no readable rows.');
  }

  const quoteAll = Boolean(options.quoteAll);
  const formatRow = (cells: string[]) =>
    quoteAll
      ? cells.map((c) => `"${c.replace(/"/g, '""')}"`).join(',')
      : stringifyCsvRow(cells, ',');

  onProgress(70, 'Writing RFC-4180 CSV…');
  const csvContent = '\uFEFF' + rows.map(formatRow).join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8' });
  const filename = buildOutputFilename(file.name, 'csv');

  onProgress(100, 'Done');
  return {
    outputs: [makeOutput(blob, filename, 'text/csv', `${rows.length} rows`)],
    summary: `Converted ${rows.length} tab-separated rows into ${filename}.`,
    sourceSizeBytes: file.size,
    outputSizeBytes: blob.size,
    durationMs: Math.round(performance.now() - start),
    previewRows: rows.slice(0, 6).map((r) => r.slice(0, 6)),
  };
}

function xmlNodeToJson(node: Element, includeAttrs: boolean): unknown {
  const obj: Record<string, unknown> = {};
  if (includeAttrs && node.attributes.length > 0) {
    const attrs: Record<string, string> = {};
    for (let i = 0; i < node.attributes.length; i++) {
      const a = node.attributes[i];
      attrs[a.name] = a.value;
    }
    obj['@attributes'] = attrs;
  }

  const childElements = Array.from(node.children);
  if (childElements.length === 0) {
    const text = (node.textContent || '').trim();
    if (Object.keys(obj).length === 0) return text;
    if (text) obj['#text'] = text;
    return obj;
  }

  for (const child of childElements) {
    const childVal = xmlNodeToJson(child, includeAttrs);
    const key = child.tagName;
    if (key in obj) {
      if (Array.isArray(obj[key])) {
        (obj[key] as unknown[]).push(childVal);
      } else {
        obj[key] = [obj[key], childVal];
      }
    } else {
      obj[key] = childVal;
    }
  }
  return obj;
}

/** XML -> JSON via non-executing DOMParser */
export async function convertXmlToJson(
  file: File,
  options: Record<string, string | number | boolean>,
  onProgress: (pct: number, label: string) => void
): Promise<ConversionResult> {
  const start = performance.now();
  onProgress(25, 'Parsing XML structure…');
  const raw = await file.text();
  const doc = new DOMParser().parseFromString(raw, 'application/xml');
  const parseErr = doc.querySelector('parsererror');
  if (parseErr) {
    throw new Error('Invalid XML syntax. Please verify all tags are properly closed.');
  }

  onProgress(65, 'Building JSON tree…');
  const includeAttrs = options.includeAttributes !== false;
  const root = doc.documentElement;
  const resultObj = { [root.tagName]: xmlNodeToJson(root, includeAttrs) };
  const pretty = options.pretty !== false;
  const jsonString = JSON.stringify(resultObj, null, pretty ? 2 : 0);
  const blob = new Blob([jsonString], { type: 'application/json;charset=utf-8' });
  const filename = buildOutputFilename(file.name, 'json');

  onProgress(100, 'Done');
  return {
    outputs: [makeOutput(blob, filename, 'application/json')],
    summary: `Parsed XML document (<${root.tagName}>) into valid JSON.`,
    sourceSizeBytes: file.size,
    outputSizeBytes: blob.size,
    durationMs: Math.round(performance.now() - start),
    previewText: jsonString.slice(0, 900),
  };
}

/** JSON -> XML */
export async function convertJsonToXml(
  file: File,
  options: Record<string, string | number | boolean>,
  onProgress: (pct: number, label: string) => void
): Promise<ConversionResult> {
  const start = performance.now();
  onProgress(25, 'Validating JSON…');
  const raw = await file.text();
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (err) {
    throw new Error(`Invalid JSON syntax: ${err instanceof Error ? err.message : 'Unable to parse.'}`);
  }

  onProgress(65, 'Serializing XML…');
  const rootName = String(options.rootName || 'root').trim() || 'root';
  const xmlString = `<?xml version="1.0" encoding="UTF-8"?>\n${jsonToXml(parsed, rootName)}\n`;
  const blob = new Blob([xmlString], { type: 'application/xml;charset=utf-8' });
  const filename = buildOutputFilename(file.name, 'xml');

  onProgress(100, 'Done');
  return {
    outputs: [makeOutput(blob, filename, 'application/xml')],
    summary: `Converted JSON into well-formed XML (<${rootName}>).`,
    sourceSizeBytes: file.size,
    outputSizeBytes: blob.size,
    durationMs: Math.round(performance.now() - start),
    previewText: xmlString.slice(0, 900),
  };
}

