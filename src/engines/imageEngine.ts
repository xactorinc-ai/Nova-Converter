import {
  buildOutputFilename,
  computeResizeDimensions,
  computeSizeSavingsPercent,
  sanitizeSvgMarkup,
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

function loadImage(src: string, revokeAfter?: boolean): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      if (revokeAfter) URL.revokeObjectURL(src);
      resolve(img);
    };
    img.onerror = () => {
      if (revokeAfter) URL.revokeObjectURL(src);
      reject(new Error('Could not decode the image file. It may be corrupted or unsupported.'));
    };
    img.src = src;
  });
}

function encodeCanvas(canvas: HTMLCanvasElement, mimeType: string, quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error(`Your browser could not encode output as ${mimeType}.`));
      },
      mimeType,
      quality
    );
  });
}

export async function convertRasterImages(
  files: File[],
  targetExt: 'webp' | 'png' | 'jpg',
  options: Record<string, string | number | boolean>,
  onProgress: (pct: number, label: string) => void
): Promise<ConversionResult> {
  const start = performance.now();
  const mimeType =
    targetExt === 'webp' ? 'image/webp' : targetExt === 'jpg' ? 'image/jpeg' : 'image/png';
  const quality = Math.min(1, Math.max(0.1, (Number(options.quality) || 85) / 100));
  const maxWidth = Number(options.maxWidth) || 0;
  const bgColor = String(options.backgroundColor || '#ffffff');

  const items: Array<{ name: string; blob: Blob; dims: string }> = [];
  let sourceTotal = 0;
  let outputTotal = 0;

  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    sourceTotal += file.size;
    onProgress(
      10 + Math.round(((i + 1) / files.length) * 76),
      `Converting ${file.name} (${i + 1}/${files.length})…`
    );

    const url = URL.createObjectURL(file);
    const img = await loadImage(url, true);

    let width = img.naturalWidth || 1;
    let height = img.naturalHeight || 1;
    if (maxWidth > 0 && width > maxWidth) {
      height = Math.max(1, Math.round((height * maxWidth) / width));
      width = maxWidth;
    }

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context is unavailable.');

    if (targetExt === 'jpg') {
      ctx.fillStyle = bgColor;
      ctx.fillRect(0, 0, width, height);
    }

    ctx.drawImage(img, 0, 0, width, height);
    const blob = await encodeCanvas(canvas, mimeType, targetExt === 'png' ? undefined : quality);
    outputTotal += blob.size;

    items.push({
      name: buildOutputFilename(file.name, targetExt),
      blob,
      dims: `${width}×${height}`,
    });
  }

  onProgress(92, 'Preparing download…');
  const savedPct = computeSizeSavingsPercent(sourceTotal, outputTotal);

  if (items.length === 1) {
    const only = items[0];
    onProgress(100, 'Done');
    return {
      outputs: [makeOutput(only.blob, only.name, mimeType, only.dims)],
      summary:
        savedPct > 0
          ? `Converted to ${targetExt.toUpperCase()} (${only.dims}) — ${savedPct}% smaller.`
          : `Converted to ${targetExt.toUpperCase()} (${only.dims}).`,
      sourceSizeBytes: sourceTotal,
      outputSizeBytes: outputTotal,
      durationMs: Math.round(performance.now() - start),
    };
  }

  const JSZip = (await import('jszip')).default;
  const zip = new JSZip();
  const usedNames = new Set<string>();
  for (const item of items) {
    let name = item.name;
    let counter = 2;
    while (usedNames.has(name)) {
      const dot = item.name.lastIndexOf('.');
      name = `${item.name.slice(0, dot)}-${counter}${item.name.slice(dot)}`;
      counter++;
    }
    usedNames.add(name);
    zip.file(name, item.blob);
  }
  const zipBlob = await zip.generateAsync({ type: 'blob' });
  const zipName = `nova-${targetExt}-batch.zip`;

  const outputs: ConvertedOutput[] = [
    makeOutput(zipBlob, zipName, 'application/zip', `${items.length} ${targetExt.toUpperCase()} files`),
  ];
  for (const item of items.slice(0, 8)) {
    outputs.push(makeOutput(item.blob, item.name, mimeType, item.dims));
  }

  onProgress(100, 'Done');
  return {
    outputs,
    summary: `Converted ${items.length} images to ${targetExt.toUpperCase()}${savedPct > 0 ? ` (${savedPct}% total size reduction)` : ''}.`,
    sourceSizeBytes: sourceTotal,
    outputSizeBytes: outputTotal,
    durationMs: Math.round(performance.now() - start),
  };
}

export async function convertSvgToPng(
  file: File,
  options: Record<string, string | number | boolean>,
  onProgress: (pct: number, label: string) => void
): Promise<ConversionResult> {
  const start = performance.now();
  onProgress(20, 'Sanitizing SVG markup…');

  const rawSvg = await file.text();
  const safeSvg = sanitizeSvgMarkup(rawSvg);
  const parser = new DOMParser();
  const doc = parser.parseFromString(safeSvg, 'image/svg+xml');
  const svgEl = doc.documentElement;
  if (!svgEl || svgEl.tagName.toLowerCase() !== 'svg') {
    throw new Error('The uploaded file does not contain a valid <svg> root element.');
  }

  // Determine natural intrinsic size from viewBox or width/height attributes
  let baseW = parseFloat(svgEl.getAttribute('width') || '');
  let baseH = parseFloat(svgEl.getAttribute('height') || '');
  const viewBox = svgEl.getAttribute('viewBox');
  if ((!baseW || !baseH) && viewBox) {
    const parts = viewBox.trim().split(/[\s,]+/).map(Number);
    if (parts.length === 4 && parts[2] > 0 && parts[3] > 0) {
      baseW = parts[2];
      baseH = parts[3];
    }
  }
  if (!Number.isFinite(baseW) || baseW <= 0) baseW = 512;
  if (!Number.isFinite(baseH) || baseH <= 0) baseH = 512;

  const scale = Math.min(4, Math.max(1, Number(options.scale) || 2));
  const outW = Math.min(8192, Math.max(1, Math.round(baseW * scale)));
  const outH = Math.min(8192, Math.max(1, Math.round(baseH * scale)));
  const transparent = options.transparent !== false;

  svgEl.setAttribute('width', String(outW));
  svgEl.setAttribute('height', String(outH));
  const serialized = new XMLSerializer().serializeToString(svgEl);

  onProgress(55, 'Rasterizing vector graphic…');
  const svgBlob = new Blob([serialized], { type: 'image/svg+xml;charset=utf-8' });
  const svgUrl = URL.createObjectURL(svgBlob);
  const img = await loadImage(svgUrl, true);

  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable.');

  if (!transparent) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, outW, outH);
  }
  ctx.drawImage(img, 0, 0, outW, outH);

  const pngBlob = await encodeCanvas(canvas, 'image/png');
  const filename = buildOutputFilename(file.name, 'png');

  onProgress(100, 'Done');
  return {
    outputs: [makeOutput(pngBlob, filename, 'image/png', `${outW}×${outH} px`)],
    summary: `Rasterized SVG to ${outW}×${outH} px PNG (${scale}× scale).`,
    sourceSizeBytes: file.size,
    outputSizeBytes: pngBlob.size,
    durationMs: Math.round(performance.now() - start),
  };
}

export async function resizeImage(
  file: File,
  options: Record<string, string | number | boolean>,
  onProgress: (pct: number, label: string) => void
): Promise<ConversionResult> {
  const start = performance.now();
  onProgress(20, 'Decoding image dimensions…');
  const url = URL.createObjectURL(file);
  const img = await loadImage(url, true);

  const reqW = parseInt(String(options.width || '0'), 10) || 0;
  const reqH = parseInt(String(options.height || '0'), 10) || 0;
  const keepAspect = options.keepAspect !== false;
  const target = computeResizeDimensions(
    img.naturalWidth || 1,
    img.naturalHeight || 1,
    reqW,
    reqH,
    keepAspect
  );

  const outputFormat = String(options.outputFormat || 'png');
  const ext = outputFormat === 'jpg' ? 'jpg' : outputFormat === 'webp' ? 'webp' : 'png';
  const mimeType =
    ext === 'jpg' ? 'image/jpeg' : ext === 'webp' ? 'image/webp' : 'image/png';

  onProgress(65, `Resizing to ${target.width}×${target.height} px…`);
  const canvas = document.createElement('canvas');
  canvas.width = target.width;
  canvas.height = target.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context is unavailable.');

  if (ext === 'jpg') {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, target.width, target.height);
  }
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, target.width, target.height);

  const blob = await encodeCanvas(canvas, mimeType, ext === 'png' ? undefined : 0.88);
  const filename = buildOutputFilename(file.name, ext, `${target.width}x${target.height}`);

  onProgress(100, 'Done');
  return {
    outputs: [makeOutput(blob, filename, mimeType, `${target.width}×${target.height} px`)],
    summary: `Resized image from ${img.naturalWidth}×${img.naturalHeight} to ${target.width}×${target.height} px (${ext.toUpperCase()}).`,
    sourceSizeBytes: file.size,
    outputSizeBytes: blob.size,
    durationMs: Math.round(performance.now() - start),
  };
}

export async function compressImageToTargetKb(
  file: File,
  options: Record<string, string | number | boolean>,
  onProgress: (pct: number, label: string) => void
): Promise<ConversionResult> {
  const start = performance.now();
  const preset = String(options.targetPreset || '50');
  const customKb = parseInt(String(options.customKb || ''), 10);
  const targetKb = Math.min(
    10240,
    Math.max(5, Number.isFinite(customKb) && customKb > 0 ? customKb : parseInt(preset, 10) || 50)
  );
  const targetBytes = targetKb * 1024;
  const outputFormat = String(options.outputFormat || 'jpg');
  const ext = outputFormat === 'webp' ? 'webp' : 'jpg';
  const mimeType = ext === 'webp' ? 'image/webp' : 'image/jpeg';

  onProgress(15, 'Decoding image in browser memory…');
  const url = URL.createObjectURL(file);
  const img = await loadImage(url, true);

  const srcW = img.naturalWidth || 1;
  const srcH = img.naturalHeight || 1;

  const renderAtScale = async (scale: number, quality: number): Promise<{ blob: Blob; w: number; h: number }> => {
    const w = Math.max(32, Math.round(srcW * scale));
    const h = Math.max(32, Math.round(srcH * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context is unavailable.');
    if (ext === 'jpg') {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, w, h);
    }
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, w, h);
    const blob = await encodeCanvas(canvas, mimeType, quality);
    return { blob, w, h };
  };

  let scale = 1;
  let best: { blob: Blob; w: number; h: number } | null = null;

  for (let pass = 0; pass < 6; pass++) {
    onProgress(25 + pass * 11, `Optimizing quality toward ${targetKb} KB…`);
    let lo = 0.08;
    let hi = 0.94;
    let passBest: { blob: Blob; w: number; h: number } | null = null;

    // Binary search highest quality whose output fits under targetBytes
    for (let i = 0; i < 6; i++) {
      const mid = (lo + hi) / 2;
      const attempt = await renderAtScale(scale, mid);
      if (attempt.blob.size <= targetBytes) {
        passBest = attempt;
        lo = mid;
      } else {
        hi = mid;
      }
      if (!best || attempt.blob.size < best.blob.size) {
        best = attempt;
      }
    }

    if (passBest) {
      best = passBest;
      break;
    }

    // Also try absolute minimum quality at this scale before shrinking dimensions
    const floorAttempt = await renderAtScale(scale, 0.08);
    if (!best || floorAttempt.blob.size < best.blob.size) {
      best = floorAttempt;
    }
    if (floorAttempt.blob.size <= targetBytes) {
      best = floorAttempt;
      break;
    }

    scale *= 0.78;
    if (Math.round(srcW * scale) < 64 && Math.round(srcH * scale) < 64) {
      break;
    }
  }

  if (!best) {
    throw new Error('Could not compress this image. Try a smaller source image.');
  }

  const savedPct = computeSizeSavingsPercent(file.size, best.blob.size);
  const hitTarget = best.blob.size <= targetBytes;
  const filename = buildOutputFilename(file.name, ext, `${targetKb}kb`);

  onProgress(100, 'Done');
  return {
    outputs: [
      makeOutput(
        best.blob,
        filename,
        mimeType,
        `${best.w}×${best.h} px · ${(best.blob.size / 1024).toFixed(1)} KB`
      ),
    ],
    summary: hitTarget
      ? `Compressed to ${(best.blob.size / 1024).toFixed(1)} KB (${best.w}×${best.h} px) — fits under your ${targetKb} KB limit${savedPct > 0 ? ` (${savedPct}% smaller)` : ''}.`
      : `Compressed as small as ${(best.blob.size / 1024).toFixed(1)} KB (${best.w}×${best.h} px). Target ${targetKb} KB could not be met without further cropping.`,
    warning: hitTarget
      ? undefined
      : 'Your requested KB cap is very tight for this image. Try cropping extra margins or choosing WebP format.',
    sourceSizeBytes: file.size,
    outputSizeBytes: best.blob.size,
    durationMs: Math.round(performance.now() - start),
  };
}


