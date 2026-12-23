import { useRef, useState } from 'react';
import { ArrowRight, FileUp, FolderOpen, X } from 'lucide-react';
import { getSuggestedToolsForFile } from '../data/tools';
import { formatBytes, getFileExtension } from '../lib/conversionUtils';
import type { ConverterTool } from '../types/converter';

interface SmartDropzoneProps {
  onSelectToolWithFile: (tool: ConverterTool, file: File) => void;
}

export function SmartDropzone({ onSelectToolWithFile }: SmartDropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [suggestions, setSuggestions] = useState<ConverterTool[]>([]);
  const [ext, setExt] = useState('');

  const handleIncomingFile = (file: File | undefined) => {
    if (!file) return;
    const extension = getFileExtension(file.name);
    setSelectedFile(file);
    setExt(extension);
    setSuggestions(getSuggestedToolsForFile(extension));
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    handleIncomingFile(file);
  };

  const clearSelection = () => {
    setSelectedFile(null);
    setSuggestions([]);
    setExt('');
    if (inputRef.current) inputRef.current.value = '';
  };

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={handleDrop}
      className={`relative rounded-2xl border transition-all duration-150 ${
        dragging
          ? 'border-violet-500 bg-violet-50/70 shadow-sm dark:border-violet-500 dark:bg-violet-950/25'
          : 'border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900'
      }`}
    >
      <input
        ref={inputRef}
        type="file"
        aria-label="Choose a file to convert"
        className="sr-only"
        onChange={(e) => handleIncomingFile(e.target.files?.[0])}
      />

      {!selectedFile ? (
        <div className="flex flex-col items-center justify-center px-6 py-10 text-center sm:px-10 sm:py-12">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-violet-50 text-violet-600 dark:bg-violet-950/60 dark:text-violet-400">
            <FileUp className="h-6 w-6" />
          </div>
          <h2 className="mt-4 font-display text-lg font-semibold text-slate-900 dark:text-white">
            Drop a file here to see matching converters
          </h2>
          <p className="mt-1.5 max-w-md text-sm text-slate-600 dark:text-slate-400">
            Works with PDF, DOCX, JPG, PNG, WebP, SVG, XLSX, CSV, JSON, Markdown, HTML, TXT, and ZIP files.
          </p>

          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="mt-6 inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 px-6 text-sm font-semibold text-white transition-opacity hover:opacity-95 whitespace-nowrap"
          >
            <FolderOpen className="h-4 w-4" />
            Choose File from Device
          </button>

          <p className="mt-4 text-xs text-slate-500 dark:text-slate-500">
            No sign-up required · Processed locally in your browser · Files never leave your device
          </p>
        </div>
      ) : (
        <div className="p-6 sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-5 dark:border-slate-800">
            <div className="min-w-0">
              <p className="text-xs font-medium text-violet-700 dark:text-violet-400">
                File detected
              </p>
              <p className="mt-0.5 truncate font-display text-base font-semibold text-slate-900 dark:text-white">
                {selectedFile.name}
              </p>
              <p className="mt-1 font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                {ext ? ext.toUpperCase() : 'UNKNOWN'} · {formatBytes(selectedFile.size)}
              </p>
            </div>
            <button
              type="button"
              onClick={clearSelection}
              aria-label="Remove selected file"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
              Choose another
            </button>
          </div>

          {suggestions.length > 0 ? (
            <div className="mt-5">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                Choose a converter for this {ext.toUpperCase()} file:
              </p>
              <div className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {suggestions.map((tool) => (
                  <button
                    key={tool.id}
                    type="button"
                    onClick={() => onSelectToolWithFile(tool, selectedFile)}
                    className="group flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3 text-left transition-colors hover:border-violet-400 hover:bg-violet-50/50 dark:border-slate-800 dark:bg-slate-950/60 dark:hover:border-violet-600 dark:hover:bg-violet-950/30"
                  >
                    <div className="min-w-0">
                      <span className="block truncate font-display text-sm font-semibold text-slate-900 dark:text-white">
                        {tool.title}
                      </span>
                      <span className="block text-xs text-slate-500 dark:text-slate-400">
                        {tool.inputLabel} → {tool.outputLabel}
                      </span>
                    </div>
                    <ArrowRight className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-violet-600 dark:group-hover:text-violet-400" />
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="mt-5 rounded-xl bg-amber-50 p-4 text-sm text-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
              <p className="font-medium">
                No direct format converter found for .{ext || 'unknown'} yet.
              </p>
              <p className="mt-1 text-xs opacity-90">
                You can still bundle this file into a compressed archive using Create ZIP Archive.
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
