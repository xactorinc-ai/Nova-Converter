import { ArrowLeft, CheckCircle2, Info, Mail, ShieldCheck } from 'lucide-react';
import { CONVERTER_TOOLS, TOOL_CATEGORIES } from '../data/tools';

interface InfoPageProps {
  onNavigate: (path: string) => void;
}

function BackHomeLink({ onNavigate }: InfoPageProps) {
  const handleBack = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    onNavigate('/');
  };

  return (
    <a
      href="/"
      onClick={handleBack}
      className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-violet-700 dark:text-slate-400 dark:hover:text-violet-400"
    >
      <ArrowLeft className="h-3.5 w-3.5" />
      Back to Home
    </a>
  );
}

export function PrivacyPage({ onNavigate }: InfoPageProps) {
  return (
    <article className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
      <BackHomeLink onNavigate={onNavigate} />

      <h1 className="mt-6 font-display text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl dark:text-white">
        Privacy &amp; File Handling
      </h1>
      <p className="mt-3 text-base leading-relaxed text-slate-600 dark:text-slate-400">
        This page documents exactly how Nova Converter handles files, browser storage, advertising readiness, and security safeguards.
      </p>

      <div className="mt-10 space-y-8 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
        <section>
          <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-slate-900 dark:text-white">
            <ShieldCheck className="h-5 w-5 text-violet-600 dark:text-violet-400" />
            1. Zero server uploads for implemented tools
          </h2>
          <p className="mt-2.5 text-slate-600 dark:text-slate-400">
            All {CONVERTER_TOOLS.length} active converters on Nova Converter — PDF, Word (.docx), Image, Spreadsheet, Markdown, JSON, XML, YAML, HTML, and ZIP — execute locally inside your browser tab using standard JavaScript libraries and Web Workers. Your file bytes never travel across the network to our servers or third-party conversion APIs.
          </p>
        </section>

        <section>
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
            2. Memory-only processing &amp; automatic cleanup
          </h2>
          <p className="mt-2.5 text-slate-600 dark:text-slate-400">
            Selected files and converted output Blobs live only in volatile browser memory (`ObjectURL`s). Whenever you click &ldquo;Clear all,&rdquo; switch converter pages, or close your tab, temporary download URLs are revoked immediately and released from memory. We do not retain, back up, or inspect user files.
          </p>
        </section>

        <section>
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
            3. Input sanitization safeguards
          </h2>
          <ul className="mt-3 space-y-2 text-slate-600 dark:text-slate-400">
            <li className="flex gap-2">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <span>HTML and XML inputs are parsed through an inert `DOMParser` instance so embedded scripts never execute.</span>
            </li>
            <li className="flex gap-2">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <span>SVG graphics have `&lt;script&gt;`, `&lt;foreignObject&gt;`, and inline event handler attributes stripped before rasterization.</span>
            </li>
            <li className="flex gap-2">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <span>ZIP extraction validates every archive entry path and blocks directory traversal attempts (`../` or absolute paths).</span>
            </li>
            <li className="flex gap-2">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <span>File size caps and a 90-second processing timeout protect low-memory devices from hanging or crashing.</span>
            </li>
          </ul>
        </section>

        <section>
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
            4. Cookies, local storage &amp; future advertising
          </h2>
          <p className="mt-2.5 text-slate-600 dark:text-slate-400">
            Nova Converter requires no account, login, or email address. Currently, the only browser storage key used is `nova-theme` to remember your light or dark appearance preference. If privacy-compliant analytics or display advertising are enabled in a future release, this policy will be updated beforehand with clear cookie and consent disclosures, and ad slots will remain separated from upload and download buttons.
          </p>
        </section>
      </div>
    </article>
  );
}

export function AboutPage({ onNavigate }: InfoPageProps) {
  const activeCategories = TOOL_CATEGORIES.filter((c) => !c.comingSoon);

  return (
    <article className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
      <BackHomeLink onNavigate={onNavigate} />

      <h1 className="mt-6 font-display text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl dark:text-white">
        About Nova Converter
      </h1>
      <p className="mt-3 text-base leading-relaxed text-slate-600 dark:text-slate-400">
        Every File. Every Format. One Simple Tool. — built so everyday file conversion is fast, transparent, and usable without an account.
      </p>

      <div className="mt-10 space-y-8 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
        <section>
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
            Why we built Nova Converter
          </h2>
          <p className="mt-2.5">
            Many online converters hide basic downloads behind account walls, slow upload queues, watermarks, or vague server-retention rules. Nova Converter takes a simpler approach: provide focused, reliable conversion utilities that run directly inside your web browser across desktop and mobile devices.
          </p>
        </section>

        <section>
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
            What is currently supported
          </h2>
          <p className="mt-2.5">
            The platform currently offers {CONVERTER_TOOLS.length} working converters across {activeCategories.length} active categories: {activeCategories.map((c) => c.name).join(', ')}. Each tool page documents its accepted input formats, file-size limits, options, and honest technical limitations.
          </p>
        </section>

        <section>
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
            What we do not fake
          </h2>
          <p className="mt-2.5">
            We do not publish fabricated user reviews, inflated traffic counts, or simulated conversion progress bars. Formats that cannot yet run reliably in the browser (such as Audio/Video transcoding, scanned PDF OCR, legacy binary `.doc`, and PowerPoint rendering) are clearly marked as not yet implemented.
          </p>
        </section>
      </div>
    </article>
  );
}

export function TermsPage({ onNavigate }: InfoPageProps) {
  return (
    <article className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
      <BackHomeLink onNavigate={onNavigate} />

      <h1 className="mt-6 font-display text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl dark:text-white">
        Terms of Service
      </h1>
      <p className="mt-3 text-base leading-relaxed text-slate-600 dark:text-slate-400">
        Plain-language terms covering use of Nova Converter&apos;s free browser-based conversion tools.
      </p>

      <div className="mt-10 space-y-8 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
        <section>
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
            1. Free, as-is utility service
          </h2>
          <p className="mt-2.5">
            Nova Converter provides browser-based file conversion tools free of charge and without requiring account registration. Tools are provided &ldquo;as is&rdquo; without warranties of uninterrupted availability or pixel-perfect layout preservation for complex documents.
          </p>
        </section>

        <section>
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
            2. Your responsibility for original files
          </h2>
          <p className="mt-2.5">
            Always keep a backup of your original files and verify converted outputs before submitting them to official portals, clients, printers, or archives. Only convert files that you own or have permission to process.
          </p>
        </section>

        <section>
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
            3. Local processing &amp; device limits
          </h2>
          <p className="mt-2.5">
            Because active converters run on your device rather than a remote server, conversion speed and maximum workable file size depend on your browser and available memory. We enforce documented per-tool size caps and timeouts to keep browser tabs responsive.
          </p>
        </section>

        <section>
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
            4. Changes to tools and policies
          </h2>
          <p className="mt-2.5">
            We may add new converters, update existing ones, or revise these terms and the Privacy Policy as the platform grows. Updated policies are posted directly on this page.
          </p>
        </section>
      </div>
    </article>
  );
}

export function ContactPage({ onNavigate }: InfoPageProps) {
  const handleLink = (e: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    onNavigate(path);
  };

  return (
    <article className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
      <BackHomeLink onNavigate={onNavigate} />

      <h1 className="mt-6 font-display text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl dark:text-white">
        Contact &amp; Feedback
      </h1>
      <p className="mt-3 text-base leading-relaxed text-slate-600 dark:text-slate-400">
        Need help choosing the right converter or want to report a formatting issue?
      </p>

      <div className="mt-8 space-y-6 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
        <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="flex items-center gap-2 font-display text-base font-semibold text-slate-900 dark:text-white">
            <Mail className="h-4 w-4 text-violet-600 dark:text-violet-400" />
            Before sending a support request
          </h2>
          <p className="mt-2.5">
            Because Nova Converter runs completely locally without a backend database or user accounts, we do not store copies of your files and there is no active contact-form server endpoint in this static build. To add live email support after deploying on GoogieHost, point your preferred support email address (for example, via your domain&apos;s mailbox) here before publishing.
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-6 dark:border-slate-800 dark:bg-slate-900/50">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            Quick self-help resources
          </h2>
          <ul className="mt-3 space-y-2">
            <li>
              ·{' '}
              <a
                href="/guides"
                onClick={(e) => handleLink(e, '/guides')}
                className="font-medium text-violet-700 hover:underline dark:text-violet-400"
              >
                Conversion Guides
              </a>{' '}
              — step-by-step instructions for Word, PDF, image KB limits, and CSV/JSON.
            </li>
            <li>
              ·{' '}
              <a
                href="/privacy"
                onClick={(e) => handleLink(e, '/privacy')}
                className="font-medium text-violet-700 hover:underline dark:text-violet-400"
              >
                Privacy &amp; File Handling
              </a>{' '}
              — how local browser memory cleanup and sanitization work.
            </li>
            <li>
              ·{' '}
              <a
                href="/hosting"
                onClick={(e) => handleLink(e, '/hosting')}
                className="font-medium text-violet-700 hover:underline dark:text-violet-400"
              >
                Hosting &amp; Architecture Guide
              </a>{' '}
              — GoogieHost deployment checklist and server requirements.
            </li>
          </ul>
        </div>
      </div>
    </article>
  );
}

export function HostingPage({ onNavigate }: InfoPageProps) {
  return (
    <article className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
      <BackHomeLink onNavigate={onNavigate} />

      <h1 className="mt-6 font-display text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl dark:text-white">
        Hosting Compatibility &amp; Architecture
      </h1>
      <p className="mt-3 text-base leading-relaxed text-slate-600 dark:text-slate-400">
        Practical evaluation of deploying Nova Converter on GoogieHost free shared hosting and static CDN platforms.
      </p>

      <div className="mt-10 space-y-8 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
        <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="flex items-center gap-2 font-display text-base font-semibold text-slate-900 dark:text-white">
            <Info className="h-4 w-4 text-violet-600 dark:text-violet-400" />
            Why client-side conversion is ideal for GoogieHost free hosting
          </h2>
          <p className="mt-2.5">
            Free shared hosting plans like GoogieHost provide Apache/LiteSpeed static file serving and limited PHP, without persistent Node.js processes, LibreOffice, ImageMagick CLI, or FFmpeg server workers. By compiling Nova Converter into static prerendered HTML, CSS, JavaScript, and lazy-loaded browser engines (`npm run build` → `dist/`), all {CONVERTER_TOOLS.length} implemented converters run reliably at zero server compute cost.
          </p>
        </section>

        <section>
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
            Deployment checklist for Apache / GoogieHost (`public_html`)
          </h2>
          <ol className="mt-3 space-y-2.5">
            <li>1. Run `npm run build` to compile static assets and prerender SEO HTML pages into `dist/`.</li>
            <li>2. Replace `https://YOUR-DOMAIN-HERE` in `dist/robots.txt` and `dist/sitemap.xml` (or set `SITE_URL=https://yourdomain.com` before building).</li>
            <li>3. Upload the contents of `dist/` (including hidden `.htaccess`) into your GoogieHost `public_html` directory via FTP or File Manager.</li>
            <li>4. Enable SSL/HTTPS in your hosting panel so modern browser APIs work securely.</li>
          </ol>
          <pre className="mt-4 overflow-x-auto rounded-lg border border-slate-200 bg-slate-950 p-4 font-mono text-xs text-slate-200 dark:border-slate-800">
{`RewriteEngine On
RewriteBase /
RewriteCond %{REQUEST_FILENAME} -f [OR]
RewriteCond %{REQUEST_FILENAME} -d
RewriteRule ^ - [L]
RewriteRule ^ index.html [L]`}
          </pre>
        </section>

        <section>
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
            What requires a separate backend later
          </h2>
          <ul className="mt-2.5 space-y-2">
            <li>· High-fidelity Word/PowerPoint visual rendering (LibreOffice server worker)</li>
            <li>· OCR text extraction for scanned PDFs (Tesseract worker or backend API)</li>
            <li>· Audio &amp; Video transcoding (FFmpeg backend queue or COOP/COEP-enabled static host for `ffmpeg.wasm`)</li>
          </ul>
        </section>
      </div>
    </article>
  );
}
