import {
  buildOutputFilename,
  computeSizeSavingsPercent,
  parseOrderedPageSequence,
  parsePageRanges,
} from '../lib/conversionUtils';
import type { ConversionResult, ConvertedOutput } from '../types/converter';

let workerConfigured = false;

async function getPdfJs() {
  const pdfjsLib = await import('pdfjs-dist');
  if (!workerConfigured) {
    const workerModule = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
    pdfjsLib.GlobalWorkerOptions.workerSrc = workerModule.default;
    workerConfigured = true;
  }
  return pdfjsLib;
}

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

function canvasToBlob(canvas: HTMLCanvasElement, mimeType: string, quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error(`Browser failed to encode image as ${mimeType}.`));
      },
      mimeType,
      quality
    );
  });
}

function loadImageElement(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error(`Could not decode image "${file.name}".`));
    };
    img.src = url;
  });
}

/** PDF -> Word (.docx) using pdfjs text extraction + docx builder */
export async function convertPdfToWord(
  file: File,
  options: Record<string, string | number | boolean>,
  onProgress: (pct: number, label: string) => void
): Promise<ConversionResult> {
  const start = performance.now();
  onProgress(10, 'Loading PDF reader…');
  const [pdfjsLib, docx] = await Promise.all([getPdfJs(), import('docx')]);

  const buffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: new Uint8Array(buffer) }).promise;
  const totalPages = pdf.numPages;

  const preserveBreaks = Boolean(options.preservePageBreaks);
  const fontSizePt = Number(options.fontSize) || 11;
  const fontSizeHalfPt = fontSizePt * 2;

  const children: Array<InstanceType<typeof docx.Paragraph>> = [];
  let totalExtractedChars = 0;
  const previewLines: string[] = [];

  for (let p = 1; p <= totalPages; p++) {
    onProgress(15 + Math.round((p / totalPages) * 65), `Reading page ${p} of ${totalPages}…`);
    const page = await pdf.getPage(p);
    const textContent = await page.getTextContent();

    // Group text items into lines using vertical baseline Y coordinate
    const lineBuckets: Array<{ y: number; items: Array<{ x: number; str: string }> }> = [];
    for (const rawItem of textContent.items) {
      if (!('str' in rawItem) || !rawItem.str.trim()) continue;
      const y = Math.round(rawItem.transform[5] / 3) * 3;
      const x = rawItem.transform[4];
      let bucket = lineBuckets.find((b) => Math.abs(b.y - y) <= 4);
      if (!bucket) {
        bucket = { y, items: [] };
        lineBuckets.push(bucket);
      }
      bucket.items.push({ x, str: rawItem.str });
    }

    lineBuckets.sort((a, b) => b.y - a.y);

    const lines = lineBuckets.map((bucket) =>
      bucket.items
        .sort((a, b) => a.x - b.x)
        .map((i) => i.str)
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim()
    );

    if (p > 1 && preserveBreaks) {
      children.push(
        new docx.Paragraph({
          children: [new docx.PageBreak()],
        })
      );
    }

    if (lines.length === 0) {
      children.push(
        new docx.Paragraph({
          children: [
            new docx.TextRun({
              text: `[Page ${p} — no selectable text found]`,
              italics: true,
              size: fontSizeHalfPt,
              color: '64748B',
            }),
          ],
        })
      );
    } else {
      for (const line of lines) {
        totalExtractedChars += line.length;
        if (previewLines.length < 18) previewLines.push(line);
        children.push(
          new docx.Paragraph({
            spacing: { after: 100 },
            children: [
              new docx.TextRun({
                text: line,
                size: fontSizeHalfPt,
                font: 'Calibri',
              }),
            ],
          })
        );
      }
    }
  }

  onProgress(88, 'Assembling Word (.docx) document…');
  const doc = new docx.Document({
    sections: [{ children }],
  });
  const blob = await docx.Packer.toBlob(doc);
  const filename = buildOutputFilename(file.name, 'docx');
  const output = makeOutput(
    blob,
    filename,
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    `${totalPages} page${totalPages === 1 ? '' : 's'} extracted`
  );

  onProgress(100, 'Done');
  return {
    outputs: [output],
    summary: `Extracted ${totalExtractedChars.toLocaleString()} characters from ${totalPages} page${totalPages === 1 ? '' : 's'} into ${filename}.`,
    sourceSizeBytes: file.size,
    outputSizeBytes: blob.size,
    durationMs: Math.round(performance.now() - start),
    warning:
      totalExtractedChars === 0
        ? 'No selectable text was detected in this PDF. It appears to contain scanned images, which require OCR (not yet supported).'
        : undefined,
    previewText: previewLines.join('\n') || undefined,
  };
}

/** Word (.docx) -> PDF using mammoth + jsPDF */
export async function convertWordToPdf(
  file: File,
  options: Record<string, string | number | boolean>,
  onProgress: (pct: number, label: string) => void
): Promise<ConversionResult> {
  const start = performance.now();
  onProgress(15, 'Reading Word document…');
  const [mammoth, { jsPDF }] = await Promise.all([import('mammoth'), import('jspdf')]);

  const buffer = await file.arrayBuffer();
  const extracted = await mammoth.extractRawText({ arrayBuffer: buffer });
  const text = extracted.value.replace(/\r\n/g, '\n').trim();

  if (!text) {
    throw new Error('This Word document contains no readable text to export.');
  }

  onProgress(55, 'Laying out PDF pages…');
  const pageSize = String(options.pageSize || 'a4') === 'letter' ? 'letter' : 'a4';
  const fontSize = Number(options.fontSize) || 11;
  const pdf = new jsPDF({ unit: 'pt', format: pageSize, orientation: 'portrait' });

  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const margin = 52;
  const maxWidth = pageWidth - margin * 2;
  const lineHeight = fontSize * 1.48;

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(fontSize);

  const paragraphs = text.split('\n');
  let cursorY = margin;

  for (const para of paragraphs) {
    const trimmed = para.trim();
    if (!trimmed) {
      cursorY += lineHeight * 0.55;
      if (cursorY > pageHeight - margin) {
        pdf.addPage();
        cursorY = margin;
      }
      continue;
    }
    const wrapped = pdf.splitTextToSize(trimmed, maxWidth) as string[];
    for (const line of wrapped) {
      if (cursorY > pageHeight - margin) {
        pdf.addPage();
        cursorY = margin;
      }
      pdf.text(line, margin, cursorY);
      cursorY += lineHeight;
    }
    cursorY += lineHeight * 0.25;
  }

  onProgress(90, 'Generating PDF file…');
  const blob = pdf.output('blob');
  const pageCount = pdf.getNumberOfPages();
  const filename = buildOutputFilename(file.name, 'pdf');

  onProgress(100, 'Done');
  return {
    outputs: [makeOutput(blob, filename, 'application/pdf', `${pageCount} page${pageCount === 1 ? '' : 's'}`)],
    summary: `Converted "${file.name}" into a ${pageCount}-page PDF document.`,
    sourceSizeBytes: file.size,
    outputSizeBytes: blob.size,
    durationMs: Math.round(performance.now() - start),
    previewText: text.slice(0, 700),
  };
}

/** PDF -> JPG or PNG pages (single image or ZIP archive) */
export async function convertPdfToImages(
  file: File,
  format: 'jpg' | 'png',
  options: Record<string, string | number | boolean>,
  onProgress: (pct: number, label: string) => void
): Promise<ConversionResult> {
  const start = performance.now();
  onProgress(10, 'Loading PDF renderer…');
  const pdfjsLib = await getPdfJs();
  const buffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: new Uint8Array(buffer) }).promise;
  const totalPages = pdf.numPages;

  const rangeText = String(options.pageRange || '').trim();
  let targetPages: number[];
  if (rangeText) {
    const parsed = parsePageRanges(rangeText, totalPages);
    if (parsed.error) throw new Error(parsed.error);
    targetPages = parsed.pages;
  } else {
    targetPages = Array.from({ length: totalPages }, (_, i) => i + 1);
  }

  const scale = Number(options.scale) || 2;
  const quality = Math.min(1, Math.max(0.1, (Number(options.quality) || 88) / 100));
  const mimeType = format === 'png' ? 'image/png' : 'image/jpeg';

  const renderedFiles: Array<{ name: string; blob: Blob }> = [];

  for (let i = 0; i < targetPages.length; i++) {
    const pageNum = targetPages[i];
    onProgress(
      12 + Math.round(((i + 1) / targetPages.length) * 73),
      `Rendering page ${pageNum} of ${totalPages}…`
    );

    const page = await pdf.getPage(pageNum);
    const viewport = page.getViewport({ scale });
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.floor(viewport.width));
    canvas.height = Math.max(1, Math.floor(viewport.height));
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas rendering context is unavailable in this browser.');

    if (format === 'jpg') {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }

    await page.render({ canvas, canvasContext: ctx, viewport }).promise;
    const blob = await canvasToBlob(canvas, mimeType, format === 'jpg' ? quality : undefined);
    const padNum = String(pageNum).padStart(String(totalPages).length, '0');
    renderedFiles.push({
      name: buildOutputFilename(file.name, format, `page-${padNum}`),
      blob,
    });
  }

  onProgress(90, 'Preparing download…');
  if (renderedFiles.length === 1) {
    const only = renderedFiles[0];
    onProgress(100, 'Done');
    return {
      outputs: [makeOutput(only.blob, only.name, mimeType, `Page ${targetPages[0]}`)],
      summary: `Rendered page ${targetPages[0]} as ${format.toUpperCase()}.`,
      sourceSizeBytes: file.size,
      outputSizeBytes: only.blob.size,
      durationMs: Math.round(performance.now() - start),
    };
  }

  const JSZip = (await import('jszip')).default;
  const zip = new JSZip();
  for (const item of renderedFiles) {
    zip.file(item.name, item.blob);
  }
  const zipBlob = await zip.generateAsync({ type: 'blob' });
  const zipName = buildOutputFilename(file.name, 'zip', `${format}-pages`);

  const outputs: ConvertedOutput[] = [
    makeOutput(zipBlob, zipName, 'application/zip', `All ${renderedFiles.length} pages bundled`),
  ];

  // Also include up to 12 individual image links for quick picking
  if (renderedFiles.length <= 12) {
    for (const item of renderedFiles) {
      outputs.push(makeOutput(item.blob, item.name, mimeType));
    }
  }

  onProgress(100, 'Done');
  return {
    outputs,
    summary: `Rendered ${renderedFiles.length} PDF page${renderedFiles.length === 1 ? '' : 's'} as ${format.toUpperCase()} and bundled into ${zipName}.`,
    sourceSizeBytes: file.size,
    outputSizeBytes: zipBlob.size,
    durationMs: Math.round(performance.now() - start),
  };
}

/** JPG / PNG images -> single PDF */
export async function convertImagesToPdf(
  files: File[],
  options: Record<string, string | number | boolean>,
  onProgress: (pct: number, label: string) => void
): Promise<ConversionResult> {
  const start = performance.now();
  onProgress(10, 'Preparing PDF builder…');
  const { PDFDocument } = await import('pdf-lib');

  const pdfDoc = await PDFDocument.create();
  const pageSizeMode = String(options.pageSize || 'a4');
  const orientationMode = String(options.orientation || 'auto');
  const margin = Number(options.margin ?? 20);
  let totalSourceBytes = 0;

  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    totalSourceBytes += file.size;
    onProgress(
      12 + Math.round(((i + 1) / files.length) * 75),
      `Embedding image ${i + 1} of ${files.length}…`
    );

    const bytes = new Uint8Array(await file.arrayBuffer());
    const lower = file.name.toLowerCase();
    let embeddedImage;

    if (lower.endsWith('.png')) {
      embeddedImage = await pdfDoc.embedPng(bytes);
    } else if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) {
      embeddedImage = await pdfDoc.embedJpg(bytes);
    } else {
      // Fallback: re-encode via canvas as PNG for unexpected valid image files
      const img = await loadImageElement(file);
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas unavailable.');
      ctx.drawImage(img, 0, 0);
      const pngBlob = await canvasToBlob(canvas, 'image/png');
      embeddedImage = await pdfDoc.embedPng(new Uint8Array(await pngBlob.arrayBuffer()));
    }

    const imgW = embeddedImage.width;
    const imgH = embeddedImage.height;

    if (pageSizeMode === 'fit') {
      const page = pdfDoc.addPage([imgW + margin * 2, imgH + margin * 2]);
      page.drawImage(embeddedImage, { x: margin, y: margin, width: imgW, height: imgH });
    } else {
      const baseW = pageSizeMode === 'letter' ? 612 : 595.28;
      const baseH = pageSizeMode === 'letter' ? 792 : 841.89;
      const isLandscape =
        orientationMode === 'landscape' || (orientationMode === 'auto' && imgW > imgH);
      const pageW = isLandscape ? baseH : baseW;
      const pageH = isLandscape ? baseW : baseH;
      const maxW = Math.max(20, pageW - margin * 2);
      const maxH = Math.max(20, pageH - margin * 2);
      const ratio = Math.min(maxW / imgW, maxH / imgH);
      const drawW = imgW * ratio;
      const drawH = imgH * ratio;
      const x = (pageW - drawW) / 2;
      const y = (pageH - drawH) / 2;

      const page = pdfDoc.addPage([pageW, pageH]);
      page.drawImage(embeddedImage, { x, y, width: drawW, height: drawH });
    }
  }

  onProgress(92, 'Saving PDF document…');
  const pdfBytes = await pdfDoc.save();
  const blob = new Blob([pdfBytes as unknown as BlobPart], { type: 'application/pdf' });
  const filename =
    files.length === 1
      ? buildOutputFilename(files[0].name, 'pdf')
      : 'nova-images-combined.pdf';

  onProgress(100, 'Done');
  return {
    outputs: [makeOutput(blob, filename, 'application/pdf', `${files.length} page${files.length === 1 ? '' : 's'}`)],
    summary: `Combined ${files.length} image${files.length === 1 ? '' : 's'} into ${filename}.`,
    sourceSizeBytes: totalSourceBytes,
    outputSizeBytes: blob.size,
    durationMs: Math.round(performance.now() - start),
  };
}

/** Merge multiple PDFs preserving vector fidelity */
export async function mergePdfs(
  files: File[],
  onProgress: (pct: number, label: string) => void
): Promise<ConversionResult> {
  if (files.length < 2) {
    throw new Error('Please add at least 2 PDF files to merge.');
  }
  const start = performance.now();
  onProgress(10, 'Initializing PDF merger…');
  const { PDFDocument } = await import('pdf-lib');

  const merged = await PDFDocument.create();
  let totalSourceBytes = 0;

  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    totalSourceBytes += file.size;
    onProgress(15 + Math.round(((i + 1) / files.length) * 70), `Merging ${file.name}…`);
    const bytes = await file.arrayBuffer();
    const doc = await PDFDocument.load(bytes);
    const copiedPages = await merged.copyPages(doc, doc.getPageIndices());
    for (const page of copiedPages) {
      merged.addPage(page);
    }
  }

  onProgress(90, 'Finalizing merged PDF…');
  const mergedBytes = await merged.save();
  const blob = new Blob([mergedBytes as unknown as BlobPart], { type: 'application/pdf' });
  const totalPages = merged.getPageCount();
  const filename = 'nova-merged.pdf';

  onProgress(100, 'Done');
  return {
    outputs: [makeOutput(blob, filename, 'application/pdf', `${totalPages} total pages`)],
    summary: `Merged ${files.length} PDFs (${totalPages} pages total) into ${filename}.`,
    sourceSizeBytes: totalSourceBytes,
    outputSizeBytes: blob.size,
    durationMs: Math.round(performance.now() - start),
  };
}

/** Split PDF by custom range, individual pages, or two halves */
export async function splitPdf(
  file: File,
  options: Record<string, string | number | boolean>,
  onProgress: (pct: number, label: string) => void
): Promise<ConversionResult> {
  const start = performance.now();
  onProgress(15, 'Reading PDF structure…');
  const { PDFDocument } = await import('pdf-lib');

  const bytes = await file.arrayBuffer();
  const sourceDoc = await PDFDocument.load(bytes);
  const totalPages = sourceDoc.getPageCount();
  const mode = String(options.mode || 'range');

  if (mode === 'range') {
    const parsed = parsePageRanges(String(options.pageRange || '1'), totalPages);
    if (parsed.error) throw new Error(parsed.error);

    onProgress(60, 'Extracting selected pages…');
    const outDoc = await PDFDocument.create();
    const indices = parsed.pages.map((p) => p - 1);
    const copied = await outDoc.copyPages(sourceDoc, indices);
    copied.forEach((p) => outDoc.addPage(p));
    const outBytes = await outDoc.save();
    const blob = new Blob([outBytes as unknown as BlobPart], { type: 'application/pdf' });
    const filename = buildOutputFilename(file.name, 'pdf', 'extracted');

    onProgress(100, 'Done');
    return {
      outputs: [makeOutput(blob, filename, 'application/pdf', `${parsed.pages.length} page${parsed.pages.length === 1 ? '' : 's'}`)],
      summary: `Extracted ${parsed.pages.length} of ${totalPages} pages (${parsed.pages.join(', ')}) into ${filename}.`,
      sourceSizeBytes: file.size,
      outputSizeBytes: blob.size,
      durationMs: Math.round(performance.now() - start),
    };
  }

  const JSZip = (await import('jszip')).default;
  const zip = new JSZip();

  if (mode === 'half') {
    if (totalPages < 2) {
      throw new Error('The PDF needs at least 2 pages to split into two halves.');
    }
    const mid = Math.ceil(totalPages / 2);
    const halves = [
      { label: 'part-1', indices: Array.from({ length: mid }, (_, i) => i) },
      { label: 'part-2', indices: Array.from({ length: totalPages - mid }, (_, i) => mid + i) },
    ];
    for (let h = 0; h < halves.length; h++) {
      onProgress(30 + h * 30, `Creating ${halves[h].label}…`);
      const outDoc = await PDFDocument.create();
      const copied = await outDoc.copyPages(sourceDoc, halves[h].indices);
      copied.forEach((p) => outDoc.addPage(p));
      const outBytes = await outDoc.save();
      zip.file(buildOutputFilename(file.name, 'pdf', halves[h].label), outBytes);
    }
    const zipBlob = await zip.generateAsync({ type: 'blob' });
    const filename = buildOutputFilename(file.name, 'zip', 'split-halves');
    onProgress(100, 'Done');
    return {
      outputs: [makeOutput(zipBlob, filename, 'application/zip', `Part 1 (1–${mid}) & Part 2 (${mid + 1}–${totalPages})`)],
      summary: `Split ${totalPages} pages into two PDFs bundled in ${filename}.`,
      sourceSizeBytes: file.size,
      outputSizeBytes: zipBlob.size,
      durationMs: Math.round(performance.now() - start),
    };
  }

  // Individual single-page PDFs
  for (let i = 0; i < totalPages; i++) {
    onProgress(20 + Math.round(((i + 1) / totalPages) * 68), `Extracting page ${i + 1} of ${totalPages}…`);
    const single = await PDFDocument.create();
    const [copied] = await single.copyPages(sourceDoc, [i]);
    single.addPage(copied);
    const outBytes = await single.save();
    const padNum = String(i + 1).padStart(String(totalPages).length, '0');
    zip.file(buildOutputFilename(file.name, 'pdf', `page-${padNum}`), outBytes);
  }

  const zipBlob = await zip.generateAsync({ type: 'blob' });
  const filename = buildOutputFilename(file.name, 'zip', 'pages');
  onProgress(100, 'Done');
  return {
    outputs: [makeOutput(zipBlob, filename, 'application/zip', `${totalPages} single-page PDFs`)],
    summary: `Split all ${totalPages} pages into individual PDF files inside ${filename}.`,
    sourceSizeBytes: file.size,
    outputSizeBytes: zipBlob.size,
    durationMs: Math.round(performance.now() - start),
  };
}

/** Compress PDF: lossless structural rewrite or rasterized JPG downsampling */
export async function compressPdf(
  file: File,
  options: Record<string, string | number | boolean>,
  onProgress: (pct: number, label: string) => void
): Promise<ConversionResult> {
  const start = performance.now();
  const level = String(options.level || 'structural');
  const buffer = await file.arrayBuffer();

  if (level === 'structural') {
    onProgress(30, 'Optimizing PDF object streams…');
    const { PDFDocument } = await import('pdf-lib');
    const doc = await PDFDocument.load(buffer, { ignoreEncryption: false });
    const outBytes = await doc.save({ useObjectStreams: true, addDefaultPage: false });
    const blob = new Blob([outBytes as unknown as BlobPart], { type: 'application/pdf' });
    const filename = buildOutputFilename(file.name, 'pdf', 'optimized');
    const savedPct = computeSizeSavingsPercent(file.size, blob.size);

    onProgress(100, 'Done');
    return {
      outputs: [makeOutput(blob, filename, 'application/pdf', savedPct > 0 ? `${savedPct}% smaller` : 'No further lossless reduction')],
      summary:
        savedPct > 0
          ? `Reduced PDF size by ${savedPct}% using lossless structural optimization.`
          : `PDF streams are already tightly packed. Try Balanced Raster mode if you need a smaller file.`,
      sourceSizeBytes: file.size,
      outputSizeBytes: blob.size,
      durationMs: Math.round(performance.now() - start),
    };
  }

  // Rasterized compression using pdfjs -> JPEG -> pdf-lib
  const scale = level === 'smallest' ? 1.1 : 1.5;
  const quality = level === 'smallest' ? 0.58 : 0.72;

  onProgress(12, 'Loading PDF renderer…');
  const [pdfjsLib, { PDFDocument }] = await Promise.all([getPdfJs(), import('pdf-lib')]);
  const srcPdf = await pdfjsLib.getDocument({ data: new Uint8Array(buffer) }).promise;
  const totalPages = srcPdf.numPages;

  const outPdf = await PDFDocument.create();
  for (let p = 1; p <= totalPages; p++) {
    onProgress(15 + Math.round((p / totalPages) * 72), `Compressing page ${p} of ${totalPages}…`);
    const page = await srcPdf.getPage(p);
    const origViewport = page.getViewport({ scale: 1 });
    const renderViewport = page.getViewport({ scale });

    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.floor(renderViewport.width));
    canvas.height = Math.max(1, Math.floor(renderViewport.height));
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable.');

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvas, canvasContext: ctx, viewport: renderViewport }).promise;

    const jpgBlob = await canvasToBlob(canvas, 'image/jpeg', quality);
    const jpgBytes = new Uint8Array(await jpgBlob.arrayBuffer());
    const embedded = await outPdf.embedJpg(jpgBytes);
    const outPage = outPdf.addPage([origViewport.width, origViewport.height]);
    outPage.drawImage(embedded, {
      x: 0,
      y: 0,
      width: origViewport.width,
      height: origViewport.height,
    });
  }

  onProgress(92, 'Saving compressed PDF…');
  const outBytes = await outPdf.save({ useObjectStreams: true });
  const blob = new Blob([outBytes as unknown as BlobPart], { type: 'application/pdf' });
  const filename = buildOutputFilename(file.name, 'pdf', 'compressed');
  const savedPct = computeSizeSavingsPercent(file.size, blob.size);

  onProgress(100, 'Done');
  return {
    outputs: [makeOutput(blob, filename, 'application/pdf', savedPct > 0 ? `${savedPct}% smaller` : 'Re-encoded PDF')],
    summary:
      savedPct > 0
        ? `Compressed ${totalPages} page${totalPages === 1 ? '' : 's'} and saved ${savedPct}% of original file size.`
        : `Completed re-encoding (${Math.abs(savedPct)}% larger than original — keep original if text-only).`,
    sourceSizeBytes: file.size,
    outputSizeBytes: blob.size,
    durationMs: Math.round(performance.now() - start),
    warning:
      savedPct <= 0
        ? 'The original PDF was already smaller than the rasterized version (common for clean text PDFs). Try Lossless Structural mode or keep the original file.'
        : 'Pages were rasterized to compressed images, so text is no longer selectable.',
  };
}

/** PDF -> Plain Text (.txt) */
export async function convertPdfToTxt(
  file: File,
  options: Record<string, string | number | boolean>,
  onProgress: (pct: number, label: string) => void
): Promise<ConversionResult> {
  const start = performance.now();
  onProgress(10, 'Loading PDF reader…');
  const pdfjsLib = await getPdfJs();
  const buffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: new Uint8Array(buffer) }).promise;
  const totalPages = pdf.numPages;
  const includeHeaders = options.includePageHeaders !== false;

  const chunks: string[] = [];
  let charCount = 0;

  for (let p = 1; p <= totalPages; p++) {
    onProgress(12 + Math.round((p / totalPages) * 80), `Extracting text from page ${p} of ${totalPages}…`);
    const page = await pdf.getPage(p);
    const content = await page.getTextContent();

    const buckets: Array<{ y: number; items: Array<{ x: number; str: string }> }> = [];
    for (const rawItem of content.items) {
      if (!('str' in rawItem) || !rawItem.str.trim()) continue;
      const y = Math.round(rawItem.transform[5] / 3) * 3;
      const x = rawItem.transform[4];
      let bucket = buckets.find((b) => Math.abs(b.y - y) <= 4);
      if (!bucket) {
        bucket = { y, items: [] };
        buckets.push(bucket);
      }
      bucket.items.push({ x, str: rawItem.str });
    }
    buckets.sort((a, b) => b.y - a.y);

    const pageText = buckets
      .map((b) =>
        b.items
          .sort((a, c) => a.x - c.x)
          .map((i) => i.str)
          .join(' ')
          .replace(/\s+/g, ' ')
          .trim()
      )
      .join('\n');

    charCount += pageText.length;
    if (includeHeaders) {
      chunks.push(`--- Page ${p} ---\n${pageText}`);
    } else if (pageText) {
      chunks.push(pageText);
    }
  }

  const fullText = chunks.join('\n\n').trim();
  const blob = new Blob([fullText], { type: 'text/plain;charset=utf-8' });
  const filename = buildOutputFilename(file.name, 'txt');

  onProgress(100, 'Done');
  return {
    outputs: [makeOutput(blob, filename, 'text/plain', `${totalPages} page${totalPages === 1 ? '' : 's'}`)],
    summary: `Extracted ${charCount.toLocaleString()} characters from ${totalPages} page${totalPages === 1 ? '' : 's'}.`,
    sourceSizeBytes: file.size,
    outputSizeBytes: blob.size,
    durationMs: Math.round(performance.now() - start),
    warning:
      charCount === 0
        ? 'No selectable text was found in this PDF. It appears to contain scanned images, which require OCR.'
        : undefined,
    previewText: fullText.slice(0, 900) || undefined,
  };
}

/** Rotate PDF pages without losing vector quality */
export async function rotatePdf(
  file: File,
  options: Record<string, string | number | boolean>,
  onProgress: (pct: number, label: string) => void
): Promise<ConversionResult> {
  const start = performance.now();
  onProgress(20, 'Reading PDF structure…');
  const { PDFDocument, degrees } = await import('pdf-lib');

  const doc = await PDFDocument.load(await file.arrayBuffer());
  const totalPages = doc.getPageCount();
  const addAngle = Number(options.angle) || 90;
  const rangeText = String(options.pageRange || '').trim();

  let targetPages: number[];
  if (rangeText) {
    const parsed = parsePageRanges(rangeText, totalPages);
    if (parsed.error) throw new Error(parsed.error);
    targetPages = parsed.pages;
  } else {
    targetPages = Array.from({ length: totalPages }, (_, i) => i + 1);
  }

  onProgress(60, 'Updating page rotation…');
  for (const pageNum of targetPages) {
    const page = doc.getPage(pageNum - 1);
    const current = page.getRotation().angle;
    page.setRotation(degrees((current + addAngle) % 360));
  }

  const outBytes = await doc.save();
  const blob = new Blob([outBytes as unknown as BlobPart], { type: 'application/pdf' });
  const filename = buildOutputFilename(file.name, 'pdf', 'rotated');

  onProgress(100, 'Done');
  return {
    outputs: [makeOutput(blob, filename, 'application/pdf', `${targetPages.length} page${targetPages.length === 1 ? '' : 's'} rotated`)],
    summary: `Rotated ${targetPages.length} of ${totalPages} page${totalPages === 1 ? '' : 's'} by ${addAngle}° clockwise.`,
    sourceSizeBytes: file.size,
    outputSizeBytes: blob.size,
    durationMs: Math.round(performance.now() - start),
  };
}

/** Reorder, reverse, or duplicate PDF pages */
export async function reorderPdfPages(
  file: File,
  options: Record<string, string | number | boolean>,
  onProgress: (pct: number, label: string) => void
): Promise<ConversionResult> {
  const start = performance.now();
  onProgress(20, 'Reading PDF pages…');
  const { PDFDocument } = await import('pdf-lib');

  const srcDoc = await PDFDocument.load(await file.arrayBuffer());
  const totalPages = srcDoc.getPageCount();
  const parsed = parseOrderedPageSequence(String(options.pageOrder || ''), totalPages);
  if (parsed.error) throw new Error(parsed.error);

  onProgress(60, 'Assembling reordered PDF…');
  const outDoc = await PDFDocument.create();
  const copied = await outDoc.copyPages(
    srcDoc,
    parsed.pages.map((p) => p - 1)
  );
  copied.forEach((p) => outDoc.addPage(p));

  const outBytes = await outDoc.save();
  const blob = new Blob([outBytes as unknown as BlobPart], { type: 'application/pdf' });
  const filename = buildOutputFilename(file.name, 'pdf', 'reordered');

  onProgress(100, 'Done');
  return {
    outputs: [makeOutput(blob, filename, 'application/pdf', `${parsed.pages.length} pages`)],
    summary: `Built reordered PDF with sequence: ${parsed.pages.slice(0, 12).join(', ')}${parsed.pages.length > 12 ? '…' : ''}.`,
    sourceSizeBytes: file.size,
    outputSizeBytes: blob.size,
    durationMs: Math.round(performance.now() - start),
  };
}

/** Stamp clean vector page numbers onto every PDF page */
export async function addPageNumbersToPdf(
  file: File,
  options: Record<string, string | number | boolean>,
  onProgress: (pct: number, label: string) => void
): Promise<ConversionResult> {
  const start = performance.now();
  onProgress(20, 'Loading PDF document…');
  const { PDFDocument, StandardFonts, rgb } = await import('pdf-lib');

  const doc = await PDFDocument.load(await file.arrayBuffer());
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const pages = doc.getPages();
  const totalPages = pages.length;

  const position = String(options.position || 'bottom-center');
  const format = String(options.format || 'page-of-total');
  const startNumber = Math.max(1, Number(options.startNumber) || 1);
  const fontSize = Math.min(24, Math.max(7, Number(options.fontSize) || 10));
  const marginY = 22;
  const marginX = 30;

  onProgress(55, 'Stamping page numbers…');
  pages.forEach((page, idx) => {
    const { width, height } = page.getSize();
    const num = startNumber + idx;
    const totalDisplay = startNumber + totalPages - 1;
    const label =
      format === 'number'
        ? String(num)
        : format === 'dash'
        ? `— ${num} —`
        : `Page ${num} of ${totalDisplay}`;

    const textW = font.widthOfTextAtSize(label, fontSize);
    let x = (width - textW) / 2;
    let y = marginY;

    if (position.startsWith('top')) y = height - marginY - fontSize;
    if (position.endsWith('left')) x = marginX;
    if (position.endsWith('right')) x = width - marginX - textW;

    page.drawText(label, {
      x: Math.max(8, x),
      y,
      size: fontSize,
      font,
      color: rgb(0.28, 0.33, 0.41),
    });
  });

  const outBytes = await doc.save();
  const blob = new Blob([outBytes as unknown as BlobPart], { type: 'application/pdf' });
  const filename = buildOutputFilename(file.name, 'pdf', 'numbered');

  onProgress(100, 'Done');
  return {
    outputs: [makeOutput(blob, filename, 'application/pdf', `${totalPages} pages numbered`)],
    summary: `Added page numbers to all ${totalPages} page${totalPages === 1 ? '' : 's'}.`,
    sourceSizeBytes: file.size,
    outputSizeBytes: blob.size,
    durationMs: Math.round(performance.now() - start),
  };
}

/** Stamp customizable text watermark across PDF pages */
export async function addWatermarkToPdf(
  file: File,
  options: Record<string, string | number | boolean>,
  onProgress: (pct: number, label: string) => void
): Promise<ConversionResult> {
  const start = performance.now();
  const watermarkText = String(options.text || '').trim();
  if (!watermarkText) {
    throw new Error('Enter watermark text before converting.');
  }

  onProgress(20, 'Loading PDF document…');
  const { PDFDocument, StandardFonts, degrees, rgb } = await import('pdf-lib');

  const doc = await PDFDocument.load(await file.arrayBuffer());
  const font = await doc.embedFont(StandardFonts.HelveticaBold);
  const pages = doc.getPages();

  const opacity = Math.min(0.9, Math.max(0.05, (Number(options.opacity) || 22) / 100));
  const fontSize = Math.min(120, Math.max(12, Number(options.fontSize) || 48));
  const diagonal = options.diagonal !== false;

  onProgress(60, 'Applying watermark…');
  for (const page of pages) {
    const { width, height } = page.getSize();
    const textW = font.widthOfTextAtSize(watermarkText, fontSize);
    if (diagonal) {
      const angleRad = (45 * Math.PI) / 180;
      const cx = width / 2;
      const cy = height / 2;
      const x = cx - (textW * Math.cos(angleRad)) / 2;
      const y = cy - (textW * Math.sin(angleRad)) / 2;
      page.drawText(watermarkText, {
        x,
        y,
        size: fontSize,
        font,
        color: rgb(0.35, 0.38, 0.46),
        opacity,
        rotate: degrees(45),
      });
    } else {
      page.drawText(watermarkText, {
        x: Math.max(16, (width - textW) / 2),
        y: (height - fontSize) / 2,
        size: fontSize,
        font,
        color: rgb(0.35, 0.38, 0.46),
        opacity,
      });
    }
  }

  const outBytes = await doc.save();
  const blob = new Blob([outBytes as unknown as BlobPart], { type: 'application/pdf' });
  const filename = buildOutputFilename(file.name, 'pdf', 'watermarked');

  onProgress(100, 'Done');
  return {
    outputs: [makeOutput(blob, filename, 'application/pdf', `${pages.length} pages`)],
    summary: `Applied "${watermarkText}" watermark across ${pages.length} page${pages.length === 1 ? '' : 's'}.`,
    sourceSizeBytes: file.size,
    outputSizeBytes: blob.size,
    durationMs: Math.round(performance.now() - start),
  };
}

