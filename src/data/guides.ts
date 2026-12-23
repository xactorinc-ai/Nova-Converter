export interface ConversionGuide {
  slug: string;
  title: string;
  seoTitle: string;
  seoDescription: string;
  summary: string;
  readingTime: string;
  primaryToolSlug: string;
  primaryToolLabel: string;
  relatedToolSlugs: string[];
  sections: Array<{
    heading: string;
    body: string[];
    bullets?: string[];
  }>;
}

export const CONVERSION_GUIDES: ConversionGuide[] = [
  {
    slug: 'how-to-convert-word-to-pdf',
    title: 'How to Convert a Word Document to PDF',
    seoTitle: 'How to Convert Word to PDF Online | Nova Converter Guides',
    seoDescription: 'Step-by-step guide to converting DOCX Word documents into shareable PDF files directly in your browser without creating an account.',
    summary: 'Turn editable .docx files into reliable, printable PDFs while understanding what formatting transfers smoothly.',
    readingTime: '3 min read',
    primaryToolSlug: 'word-to-pdf',
    primaryToolLabel: 'Open Word to PDF Converter',
    relatedToolSlugs: ['pdf-to-word', 'docx-to-txt', 'compress-pdf', 'merge-pdf'],
    sections: [
      {
        heading: 'Why convert Word documents to PDF before sharing?',
        body: [
          'PDF files lock pagination and prevent accidental edits when you send resumes, invoices, contracts, or reports to people using different computers or phones.',
        ],
      },
      {
        heading: 'Steps to convert DOCX to PDF locally',
        body: ['Follow these steps using Nova Converter without creating an account:'],
        bullets: [
          'Confirm your file uses the modern .docx format (older binary .doc files should be resaved as .docx first).',
          'Open the Word to PDF Converter and select or drop your document.',
          'Pick A4 or US Letter paper size and adjust body text size if needed.',
          'Start the conversion and review the generated page count.',
          'Download the finished PDF directly to your device.',
        ],
      },
      {
        heading: 'What to check afterward',
        body: [
          'Browser-based DOCX conversion extracts headings, paragraphs, and lists cleanly into a structured PDF. If your document relies on complex multi-column tables, floating text boxes, or embedded custom fonts, always inspect the downloaded PDF before sending.',
        ],
      },
    ],
  },
  {
    slug: 'how-to-reduce-pdf-file-size',
    title: 'How to Reduce a PDF File Size Safely',
    seoTitle: 'How to Reduce PDF File Size Without Losing Readability | Nova Converter',
    seoDescription: 'Practical advice on shrinking PDFs using lossless stream optimization versus raster compression, plus when each option works best.',
    summary: 'Choose between lossless structural optimization and raster downsampling depending on whether your PDF is text-heavy or scan-heavy.',
    readingTime: '3 min read',
    primaryToolSlug: 'compress-pdf',
    primaryToolLabel: 'Open Compress PDF Tool',
    relatedToolSlugs: ['split-pdf', 'pdf-to-jpg', 'merge-pdf', 'compress-image'],
    sections: [
      {
        heading: 'Why some PDFs are huge and others barely shrink',
        body: [
          'A PDF filled with selectable text and simple vector logos is usually tiny already. Large PDFs almost always contain high-resolution scanned pages or uncompressed photographs embedded inside the document.',
        ],
      },
      {
        heading: 'Picking the right compression mode',
        body: ['Nova Converter gives you three transparent options:'],
        bullets: [
          'Lossless Structural keeps selectable text and crisp vectors intact while repacking internal object streams.',
          'Balanced Raster renders pages to compressed JPG images at medium scale — effective for bloated scanned PDFs.',
          'Strong Raster prioritizes the smallest possible email attachment size at the cost of lower resolution and non-selectable text.',
        ],
      },
      {
        heading: 'Another trick: remove unneeded pages first',
        body: [
          'If you only need to share a few chapters of a large report, use Extract PDF Pages or Split PDF before compressing. Dropping extra pages often cuts file size more cleanly than reducing image quality.',
        ],
      },
    ],
  },
  {
    slug: 'how-to-convert-images-to-pdf',
    title: 'How to Convert Multiple Images into One PDF',
    seoTitle: 'How to Combine JPG & PNG Images into a Single PDF | Nova Converter',
    seoDescription: 'Learn how to arrange receipts, scans, or screenshots into a single cleanly formatted PDF document with margins and orientation controls.',
    summary: 'Combine photos, scanned receipts, or design screenshots into one neatly ordered PDF file directly in your browser.',
    readingTime: '2 min read',
    primaryToolSlug: 'jpg-to-pdf',
    primaryToolLabel: 'Open JPG to PDF Converter',
    relatedToolSlugs: ['png-to-pdf', 'resize-image', 'compress-image', 'pdf-to-jpg'],
    sections: [
      {
        heading: 'Preparing your images',
        body: [
          'Check whether your photos are JPG, PNG, or WebP. Use JPG to PDF for phone photos and scanned receipts, or PNG to PDF for crisp UI screenshots and diagrams. If you have oversized 4K images, resizing them first keeps the final PDF lighter.',
        ],
      },
      {
        heading: 'Ordering pages and choosing layout',
        body: ['Inside the converter workspace you can:'],
        bullets: [
          'Select up to 40 images at once.',
          'Reorder files with the up and down controls to match your desired page sequence.',
          'Pick A4 or US Letter for printing, or "Fit to image dimensions" for digital portfolios with no borders.',
          'Leave Orientation on Auto so landscape photos rotate neatly onto wide pages.',
        ],
      },
    ],
  },
  {
    slug: 'how-to-convert-csv-to-json',
    title: 'How to Convert CSV Data into Clean JSON',
    seoTitle: 'How to Convert CSV to JSON for Apps & APIs | Nova Converter',
    seoDescription: 'Turn spreadsheet exports into structured JSON arrays with delimiter auto-detection, type inference, and instant syntax preview.',
    summary: 'Move tabular CSV exports into clean JSON objects ready for web applications, APIs, or developer configuration.',
    readingTime: '3 min read',
    primaryToolSlug: 'csv-to-json',
    primaryToolLabel: 'Open CSV to JSON Converter',
    relatedToolSlugs: ['json-to-csv', 'csv-to-excel', 'json-formatter', 'tsv-to-csv'],
    sections: [
      {
        heading: 'Ensure a clean header row',
        body: [
          'The first non-empty row in your CSV becomes the JSON key names for every object. Remove extra title banners above your column headers before converting so every field maps predictably.',
        ],
      },
      {
        heading: 'Handling delimiters and data types',
        body: ['Use these settings in Nova Converter to avoid common parsing headaches:'],
        bullets: [
          'Auto-detect handles commas, semicolons (common in European spreadsheets), tabs, and pipes.',
          'Enable type inference if you want numbers like 42 and booleans like true stored natively instead of quoted strings.',
          'Turn off pretty-printing when you want compact output for production bundles.',
        ],
      },
      {
        heading: 'Validating the output afterward',
        body: [
          'After downloading your JSON, you can inspect or reformat it anytime with the JSON Formatter & Validator, or convert it to XML or YAML if another system expects those formats.',
        ],
      },
    ],
  },
  {
    slug: 'how-to-reduce-image-file-size',
    title: 'How to Reduce Image File Size Without Heavy Quality Loss',
    seoTitle: 'How to Reduce Image Size in KB Without Blur | Nova Converter',
    seoDescription: 'Learn how to compress photos and signatures to 20 KB, 50 KB, or 100 KB for online application forms while keeping faces and text clear.',
    summary: 'Hit strict KB limits for job, exam, and visa application forms by balancing format choice, quality, and pixel dimensions.',
    readingTime: '3 min read',
    primaryToolSlug: 'compress-image-to-kb',
    primaryToolLabel: 'Open Compress Image to KB',
    relatedToolSlugs: ['compress-image', 'resize-image', 'png-to-webp', 'jpg-to-pdf'],
    sections: [
      {
        heading: 'Why online forms reject large photos and signatures',
        body: [
          'Many university admission portals, government recruitment sites, and visa systems reject uploads over 20 KB, 50 KB, or 100 KB. Modern phone cameras routinely save photos at 2 MB to 6 MB, which is far larger than needed for a small profile thumbnail.',
        ],
      },
      {
        heading: 'Three levers that shrink images cleanly',
        body: ['For sharp results under a strict KB limit:'],
        bullets: [
          'Crop unnecessary background or whitespace around signatures before compressing.',
          'Choose JPG when portals explicitly require .jpg/.jpeg, or WebP for the smallest web-friendly size.',
          'Use target-KB compression to automatically find the highest quality that still fits under your cap.',
        ],
      },
      {
        heading: 'Checking legibility before you upload',
        body: [
          'Open the downloaded file at 100% zoom before submitting it to an official portal. If a signature or ID text looks too soft at 20 KB, try cropping tighter to the ink and re-running the compressor so fewer pixels are wasted on empty margins.',
        ],
      },
    ],
  },
];

export const GUIDE_BY_SLUG = new Map<string, ConversionGuide>(
  CONVERSION_GUIDES.map((g) => [g.slug, g])
);
