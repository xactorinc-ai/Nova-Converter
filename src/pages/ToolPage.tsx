import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  Download,
  FileUp,
  FolderOpen,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { CONVERSION_GUIDES } from '../data/guides';
import { CATEGORY_BY_ID, TOOL_BY_SLUG } from '../data/tools';
import { runConversion } from '../engines/runConversion';
import {
  computeSizeSavingsPercent,
  formatBytes,
  validateFileInput,
} from '../lib/conversionUtils';
import { getGuideHref, getToolHref } from '../lib/router';
import type {
  ConversionResult,
  ConversionStage,
  ConverterTool,
} from '../types/converter';

interface ToolPageProps {
  tool: ConverterTool;
  preloadedFile?: File | null;
  onConsumePreloadedFile: () => void;
  onNavigate: (path: string) => void;
}

function buildInitialOptions(tool: ConverterTool): Record<string, string | number | boolean> {
  const initial: Record<string, string | number | boolean> = {};
  for (const opt of tool.options) {
    initial[opt.id] = opt.defaultValue;
  }
  return initial;
}

export function ToolPage({
  tool,
  preloadedFile,
  onConsumePreloadedFile,
  onNavigate,
}: ToolPageProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const resultRef = useRef<HTMLDivElement>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [options, setOptions] = useState<Record<string, string | number | boolean>>(() =>
    buildInitialOptions(tool)
  );
  const [stage, setStage] = useState<ConversionStage>('idle');
  const [progressLabel, setProgressLabel] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<ConversionResult | null>(null);
  const [dragging, setDragging] = useState(false);

  const category = CATEGORY_BY_ID.get(tool.category);

  // Clean up object URLs whenever result changes or component unmounts
  const revokeResultUrls = (res: ConversionResult | null) => {
    if (!res) return;
    res.outputs.forEach((out) => {
      try {
        URL.revokeObjectURL(out.url);
      } catch {
        // Ignore already-revoked URLs
      }
    });
  };

  useEffect(() => {
    return () => {
      revokeResultUrls(result);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [result]);

  // Reset state cleanly when switching between tool pages
  useEffect(() => {
    setFiles([]);
    setOptions(buildInitialOptions(tool));
    setStage('idle');
    setProgressLabel('');
    setErrorMsg(null);
    setResult(null);
  }, [tool]);

  // Accept preloaded file forwarded from homepage SmartDropzone
  useEffect(() => {
    if (!preloadedFile) return;
    const err = validateFileInput(preloadedFile, tool.acceptExtensions, tool.maxFileSizeMB);
    if (err) {
      setErrorMsg(err);
      setStage('error');
    } else {
      setFiles([preloadedFile]);
      setStage('ready');
      setErrorMsg(null);
    }
    onConsumePreloadedFile();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preloadedFile, tool]);

  const addFiles = (incoming: FileList | File[]) => {
    const arr = Array.from(incoming);
    if (arr.length === 0) return;

    const valid: File[] = [];
    const errors: string[] = [];

    for (const file of arr) {
      const validationErr = validateFileInput(
        file,
        tool.acceptExtensions,
        tool.maxFileSizeMB
      );
      if (validationErr) {
        errors.push(validationErr);
      } else {
        valid.push(file);
      }
    }

    if (errors.length > 0 && valid.length === 0) {
      setErrorMsg(errors[0]);
      setStage(files.length > 0 ? 'ready' : 'error');
      return;
    }

    revokeResultUrls(result);
    setResult(null);
    setErrorMsg(errors.length > 0 ? errors[0] : null);

    setFiles((prev) => {
      const maxFiles = tool.maxFiles ?? 40;
      const next = tool.multiple ? [...prev, ...valid].slice(0, maxFiles) : [valid[0]];
      return next;
    });
    setStage('ready');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const removeFile = (index: number) => {
    setFiles((prev) => {
      const next = prev.filter((_, i) => i !== index);
      if (next.length === 0) {
        setStage('idle');
        setResult(null);
      }
      return next;
    });
  };

  const moveFile = (index: number, delta: -1 | 1) => {
    setFiles((prev) => {
      const target = index + delta;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(index, 1);
      copy.splice(target, 0, moved);
      return copy;
    });
  };

  const handleReset = () => {
    revokeResultUrls(result);
    setFiles([]);
    setResult(null);
    setErrorMsg(null);
    setProgressLabel('');
    setStage('idle');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleConvert = async () => {
    if (files.length === 0) {
      setErrorMsg('Please choose a file first.');
      setStage('error');
      return;
    }
    if (tool.id === 'merge-pdf' && files.length < 2) {
      setErrorMsg('Please add at least 2 PDF files to merge.');
      setStage('error');
      return;
    }

    revokeResultUrls(result);
    setResult(null);
    setErrorMsg(null);
    setProgressLabel('Preparing file in browser memory…');
    setStage('processing');

    try {
      const conversionResult = await runConversion(
        tool,
        files,
        options,
        (_pct, label) => {
          setProgressLabel(label);
        }
      );
      setResult(conversionResult);
      setStage('done');
      requestAnimationFrame(() => {
        resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'An unexpected error occurred while converting this file.'
      );
      setStage('error');
    }
  };

  const handleLink = (e: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    onNavigate(path);
  };

  const acceptAttr =
    tool.acceptExtensions.includes('*')
      ? undefined
      : tool.acceptExtensions.map((e) => `.${e}`).join(',');

  const totalInputBytes = files.reduce((acc, f) => acc + f.size, 0);
  const relatedTools = tool.relatedSlugs
    .map((slug) => TOOL_BY_SLUG.get(slug))
    .filter((t): t is ConverterTool => Boolean(t));
  const matchingGuide = CONVERSION_GUIDES.find(
    (guide) => guide.primaryToolSlug === tool.slug
  );

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="mb-6 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
        <a
          href="/"
          onClick={(e) => handleLink(e, '/')}
          className="inline-flex items-center gap-1 hover:text-violet-700 dark:hover:text-violet-400"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Home
        </a>
        <span aria-hidden="true">/</span>
        {category && (
          <>
            <a
              href={`/all-tools?category=${category.id}`}
              onClick={(e) => handleLink(e, `/all-tools?category=${category.id}`)}
              className="hover:text-violet-700 dark:hover:text-violet-400"
            >
              {category.name}
            </a>
            <span aria-hidden="true">/</span>
          </>
        )}
        <span className="font-medium text-slate-900 dark:text-slate-200">{tool.title}</span>
      </nav>

      {/* Tool Heading */}
      <header className="text-center">
        <h1 className="font-display text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl dark:text-white">
          {tool.title}
        </h1>
        <p className="mx-auto mt-3 max-w-2xl text-sm leading-relaxed text-slate-600 sm:text-base dark:text-slate-400">
          {tool.description}
        </p>
        <p className="mt-3 font-mono text-xs text-slate-500 dark:text-slate-400">
          {tool.inputLabel} → {tool.outputLabel} · Max {tool.maxFileSizeMB} MB
          {tool.multiple ? ` · Up to ${tool.maxFiles ?? 40} files` : ''} · Local browser processing
        </p>
      </header>

      {/* Interactive Workspace */}
      <section
        aria-label={`${tool.title} workspace`}
        className="mt-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8 dark:border-slate-800 dark:bg-slate-900"
      >
        <input
          ref={fileInputRef}
          type="file"
          multiple={tool.multiple}
          accept={acceptAttr}
          aria-label={`Upload ${tool.inputLabel} file`}
          className="sr-only"
          onChange={(e) => {
            if (e.target.files) addFiles(e.target.files);
          }}
        />

        {/* Dropzone */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            if (e.dataTransfer.files) addFiles(e.dataTransfer.files);
          }}
          className={`rounded-xl border border-dashed transition-colors ${
            dragging
              ? 'border-violet-500 bg-violet-50/70 dark:border-violet-500 dark:bg-violet-950/25'
              : 'border-slate-300 bg-slate-50/70 dark:border-slate-700 dark:bg-slate-950/50'
          }`}
        >
          <div
            className={`flex flex-col items-center justify-center px-6 text-center ${
              files.length > 0 ? 'py-5' : 'py-9'
            }`}
          >
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white text-violet-600 shadow-sm dark:bg-slate-900 dark:text-violet-400">
              <FileUp className="h-5 w-5" />
            </div>
            <p className="mt-3 font-display text-sm font-semibold text-slate-900 dark:text-white">
              {files.length > 0
                ? tool.multiple
                  ? 'Drop additional files here or add more'
                  : 'Drop a different file to replace'
                : `Drop your ${tool.inputLabel} ${tool.multiple ? 'file(s)' : 'file'} here`}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Accepted:{' '}
              {tool.acceptExtensions.includes('*')
                ? 'Any file type'
                : tool.acceptExtensions.map((e) => `.${e.toUpperCase()}`).join(', ')}{' '}
              · Up to {tool.maxFileSizeMB} MB per file
            </p>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="mt-4 inline-flex h-10 items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-900 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:hover:bg-slate-800"
            >
              <FolderOpen className="h-4 w-4" />
              {files.length > 0 && tool.multiple ? 'Add More Files' : 'Choose File'}
            </button>
          </div>
        </div>

        {/* Selected File List */}
        {files.length > 0 && (
          <div className="mt-6">
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span>
                {files.length} {files.length === 1 ? 'file' : 'files'} selected ·{' '}
                <span className="font-mono tabular-nums">{formatBytes(totalInputBytes)}</span>
              </span>
              <button
                type="button"
                onClick={handleReset}
                className="font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
              >
                Clear all
              </button>
            </div>

            <ul className="mt-2.5 divide-y divide-slate-200 rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
              {files.map((file, idx) => (
                <li
                  key={`${file.name}-${file.size}-${idx}`}
                  className="flex items-center justify-between gap-3 px-4 py-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-900 dark:text-white">
                      {file.name}
                    </p>
                    <p className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                      {formatBytes(file.size)}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    {tool.multiple && files.length > 1 && (
                      <>
                        <button
                          type="button"
                          onClick={() => moveFile(idx, -1)}
                          disabled={idx === 0 || stage === 'processing'}
                          aria-label={`Move ${file.name} up`}
                          className="flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 disabled:opacity-30 dark:text-slate-400 dark:hover:bg-slate-800"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveFile(idx, 1)}
                          disabled={idx === files.length - 1 || stage === 'processing'}
                          aria-label={`Move ${file.name} down`}
                          className="flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 disabled:opacity-30 dark:text-slate-400 dark:hover:bg-slate-800"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => removeFile(idx)}
                      disabled={stage === 'processing'}
                      aria-label={`Remove ${file.name}`}
                      className="flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-red-50 hover:text-red-600 disabled:opacity-30 dark:text-slate-400 dark:hover:bg-red-950/40 dark:hover:text-red-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Conversion Options */}
        {tool.options.length > 0 && (
          <div className="mt-6 border-t border-slate-200 pt-6 dark:border-slate-800">
            <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              Conversion Options
            </h2>
            <div className="mt-4 grid gap-5 sm:grid-cols-2">
              {tool.options.map((opt) => {
                const value = options[opt.id];
                const inputId = `opt-${tool.id}-${opt.id}`;

                if (opt.type === 'select') {
                  return (
                    <div key={opt.id}>
                      <label
                        htmlFor={inputId}
                        className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                      >
                        {opt.label}
                      </label>
                      <div className="relative mt-1.5">
                        <select
                          id={inputId}
                          value={String(value)}
                          onChange={(e) =>
                            setOptions((prev) => ({ ...prev, [opt.id]: e.target.value }))
                          }
                          className="h-10 w-full appearance-none rounded-lg border border-slate-200 bg-white pl-3 pr-9 text-sm text-slate-900 focus:border-violet-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                        >
                          {opt.choices?.map((c) => (
                            <option key={c.value} value={c.value}>
                              {c.label}
                            </option>
                          ))}
                        </select>
                        <ChevronDown
                          aria-hidden="true"
                          className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                        />
                      </div>
                      {opt.helperText && (
                        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                          {opt.helperText}
                        </p>
                      )}
                    </div>
                  );
                }

                if (opt.type === 'range') {
                  return (
                    <div key={opt.id}>
                      <div className="flex items-center justify-between">
                        <label
                          htmlFor={inputId}
                          className="text-xs font-medium text-slate-700 dark:text-slate-300"
                        >
                          {opt.label}
                        </label>
                        <span className="font-mono text-xs tabular-nums text-slate-900 dark:text-white">
                          {String(value)}
                          {opt.unit ?? ''}
                        </span>
                      </div>
                      <input
                        id={inputId}
                        type="range"
                        min={opt.min}
                        max={opt.max}
                        step={opt.step}
                        value={Number(value)}
                        onChange={(e) =>
                          setOptions((prev) => ({ ...prev, [opt.id]: Number(e.target.value) }))
                        }
                        className="mt-2.5 w-full accent-violet-600"
                      />
                    </div>
                  );
                }

                if (opt.type === 'toggle') {
                  return (
                    <label
                      key={opt.id}
                      htmlFor={inputId}
                      className="flex cursor-pointer items-center gap-3 self-end py-2 text-sm text-slate-700 dark:text-slate-300"
                    >
                      <input
                        id={inputId}
                        type="checkbox"
                        checked={Boolean(value)}
                        onChange={(e) =>
                          setOptions((prev) => ({ ...prev, [opt.id]: e.target.checked }))
                        }
                        className="h-4 w-4 rounded border-slate-300 accent-violet-600"
                      />
                      <span>{opt.label}</span>
                    </label>
                  );
                }

                if (opt.type === 'color') {
                  return (
                    <div key={opt.id}>
                      <label
                        htmlFor={inputId}
                        className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                      >
                        {opt.label}
                      </label>
                      <div className="mt-1.5 flex items-center gap-3">
                        <input
                          id={inputId}
                          type="color"
                          value={String(value)}
                          onChange={(e) =>
                            setOptions((prev) => ({ ...prev, [opt.id]: e.target.value }))
                          }
                          className="h-9 w-12 cursor-pointer rounded-md border border-slate-200 bg-white p-0.5 dark:border-slate-700 dark:bg-slate-950"
                        />
                        <span className="font-mono text-xs uppercase text-slate-600 dark:text-slate-400">
                          {String(value)}
                        </span>
                      </div>
                    </div>
                  );
                }

                return (
                  <div key={opt.id}>
                    <label
                      htmlFor={inputId}
                      className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                    >
                      {opt.label}
                    </label>
                    <input
                      id={inputId}
                      type="text"
                      value={String(value)}
                      placeholder={opt.placeholder}
                      onChange={(e) =>
                        setOptions((prev) => ({ ...prev, [opt.id]: e.target.value }))
                      }
                      className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-violet-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:placeholder:text-slate-500"
                    />
                    {opt.helperText && (
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        {opt.helperText}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Primary Action */}
        <div className="mt-7 flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 pt-6 dark:border-slate-800">
          <p className="inline-flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            Processed locally — your files are not uploaded anywhere.
          </p>

          <button
            type="button"
            onClick={handleConvert}
            disabled={files.length === 0 || stage === 'processing'}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 px-6 text-sm font-semibold text-white transition-opacity hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap"
          >
            {stage === 'processing' ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Converting…
              </>
            ) : (
              <>
                Convert to {tool.outputLabel}
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>
        </div>

        {/* Processing Status */}
        {stage === 'processing' && (
          <div className="mt-5 rounded-xl bg-slate-50 p-4 dark:bg-slate-950/70" role="status" aria-live="polite">
            <div className="flex items-center gap-2.5 text-xs font-medium text-slate-700 dark:text-slate-300">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-violet-600 dark:text-violet-400" />
              <span>{progressLabel || 'Processing locally in your browser…'}</span>
            </div>
            <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
              <div className="h-full w-2/5 animate-pulse rounded-full bg-gradient-to-r from-violet-600 to-blue-600" />
            </div>
          </div>
        )}

        {/* Error Alert */}
        {errorMsg && (
          <div
            role="alert"
            className="mt-5 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-200"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400" />
            <p>{errorMsg}</p>
          </div>
        )}

        {/* Result & Download Section */}
        {stage === 'done' && result && (
          <div
            ref={resultRef}
            role="status"
            aria-live="polite"
            className="mt-6 rounded-xl border border-emerald-200 bg-emerald-50/60 p-5 dark:border-emerald-900/60 dark:bg-emerald-950/20"
          >
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <div>
                  <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                    Conversion complete
                  </h2>
                  <p className="mt-0.5 text-sm text-slate-700 dark:text-slate-300">
                    {result.summary}
                  </p>
                  <p className="mt-1 font-mono text-xs tabular-nums text-slate-600 dark:text-slate-400">
                    Input {formatBytes(result.sourceSizeBytes)} → Output{' '}
                    {formatBytes(result.outputSizeBytes)}
                    {(() => {
                      const pct = computeSizeSavingsPercent(
                        result.sourceSizeBytes,
                        result.outputSizeBytes
                      );
                      if (pct > 0) return ` (${pct}% smaller)`;
                      if (pct < 0) return ` (+${Math.abs(pct)}%)`;
                      return '';
                    })()}{' '}
                    · {(result.durationMs / 1000).toFixed(2)}s
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Convert another
              </button>
            </div>

            {result.warning && (
              <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
                Note: {result.warning}
              </p>
            )}

            <ul className="mt-4 divide-y divide-emerald-200/70 rounded-lg border border-emerald-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
              {result.outputs.map((out, index) => (
                <li
                  key={out.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                      {out.filename}
                    </p>
                    <p className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                      {formatBytes(out.sizeBytes)}
                      {out.note ? ` · ${out.note}` : ''}
                    </p>
                  </div>
                  <a
                    href={out.url}
                    download={out.filename}
                    className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg px-4 text-xs font-semibold transition-colors whitespace-nowrap ${
                      index === 0
                        ? 'bg-slate-900 text-white hover:bg-slate-800 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100'
                        : 'border border-slate-300 bg-white text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download
                  </a>
                </li>
              ))}
            </ul>

            {/* Safe Plain-Text Preview */}
            {result.previewText && (
              <div className="mt-4">
                <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
                  Output preview
                </p>
                <pre className="mt-1.5 max-h-48 overflow-auto rounded-lg border border-slate-200 bg-white p-3 font-mono text-xs leading-relaxed text-slate-800 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200">
                  {result.previewText}
                </pre>
              </div>
            )}

            {/* Safe Tabular Preview */}
            {result.previewRows && result.previewRows.length > 0 && (
              <div className="mt-4 overflow-x-auto rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950">
                <table className="min-w-full divide-y divide-slate-200 text-left text-xs dark:divide-slate-800">
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                    {result.previewRows.map((row, rIdx) => (
                      <tr key={rIdx} className={rIdx === 0 ? 'bg-slate-50 font-semibold dark:bg-slate-900' : ''}>
                        {row.map((cell, cIdx) => (
                          <td
                            key={cIdx}
                            className="max-w-[180px] truncate px-3 py-2 text-slate-700 dark:text-slate-300"
                          >
                            {cell}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Supported Formats & Processing Summary */}
      <section
        aria-label="Supported formats and processing summary"
        className="mt-8 rounded-2xl border border-slate-200 bg-slate-50/70 p-6 dark:border-slate-800 dark:bg-slate-900/50"
      >
        <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
          Supported Formats &amp; Processing Summary
        </h2>
        <dl className="mt-4 grid gap-4 text-xs sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <dt className="text-slate-500 dark:text-slate-400">Input formats</dt>
            <dd className="mt-1 font-mono font-medium text-slate-900 dark:text-slate-100">
              {tool.acceptExtensions.includes('*')
                ? 'Any file'
                : tool.acceptExtensions.map((e) => `.${e.toUpperCase()}`).join(', ')}
            </dd>
          </div>
          <div>
            <dt className="text-slate-500 dark:text-slate-400">Output format</dt>
            <dd className="mt-1 font-mono font-medium text-slate-900 dark:text-slate-100">
              {tool.outputLabel}
            </dd>
          </div>
          <div>
            <dt className="text-slate-500 dark:text-slate-400">Max file size</dt>
            <dd className="mt-1 font-mono font-medium text-slate-900 dark:text-slate-100">
              {tool.maxFileSizeMB} MB / file
            </dd>
          </div>
          <div>
            <dt className="text-slate-500 dark:text-slate-400">Multiple files</dt>
            <dd className="mt-1 font-medium text-slate-900 dark:text-slate-100">
              {tool.multiple ? `Yes (up to ${tool.maxFiles ?? 40})` : 'Single file'}
            </dd>
          </div>
          <div>
            <dt className="text-slate-500 dark:text-slate-400">Processing location</dt>
            <dd className="mt-1 font-medium text-emerald-700 dark:text-emerald-400">
              Browser local
            </dd>
          </div>
        </dl>

        {matchingGuide && (
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4 text-xs dark:border-slate-800">
            <span className="inline-flex items-center gap-2 text-slate-600 dark:text-slate-400">
              <BookOpen className="h-3.5 w-3.5 text-violet-600 dark:text-violet-400" />
              Need tips for better results?
            </span>
            <a
              href={getGuideHref(matchingGuide.slug)}
              onClick={(e) => handleLink(e, getGuideHref(matchingGuide.slug))}
              className="inline-flex items-center gap-1 font-semibold text-violet-700 hover:underline dark:text-violet-400"
            >
              Read: {matchingGuide.title}
              <ArrowRight className="h-3.5 w-3.5" />
            </a>
          </div>
        )}
      </section>

      {/* Instructions & Limitations */}
      <div className="mt-12 grid gap-8 md:grid-cols-2">
        <section>
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            How to convert {tool.inputLabel} to {tool.outputLabel}
          </h2>
          <ol className="mt-4 space-y-3 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            {tool.instructions.map((step, i) => (
              <li key={i} className="flex gap-3">
                <span className="font-mono text-xs font-semibold text-violet-700 dark:text-violet-400">
                  0{i + 1}
                </span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
        </section>

        <section>
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            Limitations &amp; Privacy
          </h2>
          <ul className="mt-4 space-y-2.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            {tool.limitations.map((lim, i) => (
              <li key={i} className="flex gap-2.5">
                <span aria-hidden="true" className="text-slate-400">
                  ·
                </span>
                <span>{lim}</span>
              </li>
            ))}
            <li className="flex gap-2.5">
              <span aria-hidden="true" className="text-slate-400">
                ·
              </span>
              <span>
                Files are handled exclusively in local browser memory with zero remote storage or account tracking.
              </span>
            </li>
          </ul>
        </section>
      </div>

      {/* Tool FAQ */}
      {tool.faqs.length > 0 && (
        <section className="mt-12 border-t border-slate-200 pt-10 dark:border-slate-800">
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
            Common Questions
          </h2>
          <div className="mt-4 divide-y divide-slate-200 border-y border-slate-200 dark:divide-slate-800 dark:border-slate-800">
            {tool.faqs.map((faq) => (
              <details key={faq.question} className="group py-4">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-display text-sm font-semibold text-slate-900 dark:text-white">
                  <span>{faq.question}</span>
                  <ChevronDown
                    aria-hidden="true"
                    className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-open:rotate-180"
                  />
                </summary>
                <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                  {faq.answer}
                </p>
              </details>
            ))}
          </div>
        </section>
      )}

      {/* Related Converters */}
      {relatedTools.length > 0 && (
        <section className="mt-12 border-t border-slate-200 pt-10 dark:border-slate-800">
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
            Related Converters
          </h2>
          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {relatedTools.map((rel) => (
              <a
                key={rel.id}
                href={getToolHref(rel.slug)}
                onClick={(e) => handleLink(e, getToolHref(rel.slug))}
                className="group rounded-xl border border-slate-200 bg-white p-4 transition-colors hover:border-violet-400 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-violet-600"
              >
                <p className="font-mono text-xs text-slate-500 dark:text-slate-400">
                  {rel.inputLabel} → {rel.outputLabel}
                </p>
                <p className="mt-1 font-display text-sm font-semibold text-slate-900 group-hover:text-violet-700 dark:text-white dark:group-hover:text-violet-400">
                  {rel.title}
                </p>
              </a>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
