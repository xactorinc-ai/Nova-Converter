import type { ConversionResult, ConverterTool } from '../types/converter';

const PROCESSING_TIMEOUT_MS = 90_000;

function withTimeout<T>(promise: Promise<T>, ms: number, toolTitle: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(
        new Error(
          `${toolTitle} timed out after ${Math.round(ms / 1000)} seconds. Try a smaller file or lower resolution setting.`
        )
      );
    }, ms);
    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

async function dispatchConversion(
  tool: ConverterTool,
  files: File[],
  options: Record<string, string | number | boolean>,
  onProgress: (pct: number, label: string) => void
): Promise<ConversionResult> {
  const first = files[0];

  switch (tool.id) {
    // PDF Tools — dynamically load pdfEngine only when a PDF tool runs
    case 'pdf-to-word': {
      const { convertPdfToWord } = await import('./pdfEngine');
      return convertPdfToWord(first, options, onProgress);
    }
    case 'word-to-pdf': {
      const { convertWordToPdf } = await import('./pdfEngine');
      return convertWordToPdf(first, options, onProgress);
    }
    case 'pdf-to-jpg': {
      const { convertPdfToImages } = await import('./pdfEngine');
      return convertPdfToImages(first, 'jpg', options, onProgress);
    }
    case 'pdf-to-png': {
      const { convertPdfToImages } = await import('./pdfEngine');
      return convertPdfToImages(first, 'png', options, onProgress);
    }
    case 'pdf-to-txt': {
      const { convertPdfToTxt } = await import('./pdfEngine');
      return convertPdfToTxt(first, options, onProgress);
    }
    case 'jpg-to-pdf':
    case 'png-to-pdf': {
      const { convertImagesToPdf } = await import('./pdfEngine');
      return convertImagesToPdf(files, options, onProgress);
    }
    case 'merge-pdf': {
      const { mergePdfs } = await import('./pdfEngine');
      return mergePdfs(files, onProgress);
    }
    case 'split-pdf': {
      const { splitPdf } = await import('./pdfEngine');
      return splitPdf(first, options, onProgress);
    }
    case 'extract-pdf-pages': {
      const { splitPdf } = await import('./pdfEngine');
      return splitPdf(first, { ...options, mode: 'range' }, onProgress);
    }
    case 'reorder-pdf-pages': {
      const { reorderPdfPages } = await import('./pdfEngine');
      return reorderPdfPages(first, options, onProgress);
    }
    case 'rotate-pdf': {
      const { rotatePdf } = await import('./pdfEngine');
      return rotatePdf(first, options, onProgress);
    }
    case 'add-page-numbers': {
      const { addPageNumbersToPdf } = await import('./pdfEngine');
      return addPageNumbersToPdf(first, options, onProgress);
    }
    case 'add-watermark': {
      const { addWatermarkToPdf } = await import('./pdfEngine');
      return addWatermarkToPdf(first, options, onProgress);
    }
    case 'compress-pdf': {
      const { compressPdf } = await import('./pdfEngine');
      return compressPdf(first, options, onProgress);
    }

    // Image Tools — dynamically load lightweight imageEngine only when needed
    case 'png-to-webp':
    case 'jpg-to-webp': {
      const { convertRasterImages } = await import('./imageEngine');
      return convertRasterImages(files, 'webp', options, onProgress);
    }
    case 'webp-to-png':
    case 'jpg-to-png':
    case 'bmp-to-png': {
      const { convertRasterImages } = await import('./imageEngine');
      return convertRasterImages(files, 'png', options, onProgress);
    }
    case 'webp-to-jpg':
    case 'png-to-jpg':
    case 'bmp-to-jpg': {
      const { convertRasterImages } = await import('./imageEngine');
      return convertRasterImages(files, 'jpg', options, onProgress);
    }
    case 'compress-image': {
      const { convertRasterImages } = await import('./imageEngine');
      const target = String(options.outputFormat) === 'jpg' ? 'jpg' : 'webp';
      return convertRasterImages(files, target, options, onProgress);
    }
    case 'compress-image-to-kb': {
      const { compressImageToTargetKb } = await import('./imageEngine');
      return compressImageToTargetKb(first, options, onProgress);
    }
    case 'resize-image': {
      const { resizeImage } = await import('./imageEngine');
      return resizeImage(first, options, onProgress);
    }
    case 'svg-to-png': {
      const { convertSvgToPng } = await import('./imageEngine');
      return convertSvgToPng(first, options, onProgress);
    }

    // Spreadsheet, Document, Data & Archive Tools — dynamically load dataEngine
    case 'excel-to-pdf': {
      const { convertExcelToPdf } = await import('./dataEngine');
      return convertExcelToPdf(first, options, onProgress);
    }
    case 'csv-to-excel': {
      const { convertCsvToExcel } = await import('./dataEngine');
      return convertCsvToExcel(first, options, onProgress);
    }
    case 'excel-to-csv': {
      const { convertExcelToCsv } = await import('./dataEngine');
      return convertExcelToCsv(first, options, onProgress);
    }
    case 'tsv-to-csv': {
      const { convertTsvToCsv } = await import('./dataEngine');
      return convertTsvToCsv(first, options, onProgress);
    }
    case 'csv-to-json': {
      const { convertCsvToJson } = await import('./dataEngine');
      return convertCsvToJson(first, options, onProgress);
    }
    case 'json-to-csv': {
      const { convertJsonToCsv } = await import('./dataEngine');
      return convertJsonToCsv(first, options, onProgress);
    }
    case 'markdown-to-html': {
      const { convertMarkdownToHtml } = await import('./dataEngine');
      return convertMarkdownToHtml(first, options, onProgress);
    }
    case 'markdown-to-pdf': {
      const { convertMarkdownToPdf } = await import('./dataEngine');
      return convertMarkdownToPdf(first, options, onProgress);
    }
    case 'txt-to-pdf': {
      const { convertTxtToPdf } = await import('./dataEngine');
      return convertTxtToPdf(first, options, onProgress);
    }
    case 'txt-to-docx': {
      const { convertTxtToDocx } = await import('./dataEngine');
      return convertTxtToDocx(first, options, onProgress);
    }
    case 'html-to-pdf': {
      const { convertHtmlToPdf } = await import('./dataEngine');
      return convertHtmlToPdf(first, options, onProgress);
    }
    case 'docx-to-txt': {
      const { convertDocxToTxt } = await import('./dataEngine');
      return convertDocxToTxt(first, onProgress);
    }
    case 'json-to-yaml': {
      const { convertJsonToYaml } = await import('./dataEngine');
      return convertJsonToYaml(first, onProgress);
    }
    case 'json-formatter': {
      const { formatJsonFile } = await import('./dataEngine');
      return formatJsonFile(first, options, onProgress);
    }
    case 'xml-to-json': {
      const { convertXmlToJson } = await import('./dataEngine');
      return convertXmlToJson(first, options, onProgress);
    }
    case 'json-to-xml': {
      const { convertJsonToXml } = await import('./dataEngine');
      return convertJsonToXml(first, options, onProgress);
    }
    case 'html-to-text': {
      const { convertHtmlToText } = await import('./dataEngine');
      return convertHtmlToText(first, onProgress);
    }
    case 'create-zip': {
      const { createZipArchive } = await import('./dataEngine');
      return createZipArchive(files, options, onProgress);
    }
    case 'extract-zip': {
      const { extractZipArchive } = await import('./dataEngine');
      return extractZipArchive(first, onProgress);
    }

    default:
      throw new Error(`The "${tool.title}" converter is not yet implemented.`);
  }
}

export async function runConversion(
  tool: ConverterTool,
  files: File[],
  options: Record<string, string | number | boolean>,
  onProgress: (pct: number, label: string) => void
): Promise<ConversionResult> {
  if (files.length === 0) {
    throw new Error('Please choose at least one file before converting.');
  }
  return withTimeout(
    dispatchConversion(tool, files, options, onProgress),
    PROCESSING_TIMEOUT_MS,
    tool.title
  );
}
