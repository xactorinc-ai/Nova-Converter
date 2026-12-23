export type ToolCategoryId =
  | 'pdf'
  | 'document'
  | 'image'
  | 'spreadsheet'
  | 'text-data'
  | 'archive'
  | 'audio'
  | 'video';

export interface ToolCategory {
  id: ToolCategoryId;
  name: string;
  shortName: string;
  description: string;
  comingSoon?: boolean;
  comingSoonNote?: string;
}

export type OptionType = 'select' | 'range' | 'toggle' | 'text' | 'color';

export interface ToolOptionDef {
  id: string;
  label: string;
  type: OptionType;
  defaultValue: string | number | boolean;
  helperText?: string;
  choices?: Array<{ value: string; label: string }>;
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  placeholder?: string;
}

export interface ToolFaq {
  question: string;
  answer: string;
}

export interface ConverterTool {
  id: string;
  slug: string; // e.g. "pdf-to-word" -> URL "/pdf-to-word"
  title: string;
  shortTitle: string;
  category: ToolCategoryId;
  description: string;
  seoTitle: string;
  seoDescription: string;
  inputLabel: string;
  outputLabel: string;
  acceptExtensions: string[]; // lowercase without dot, e.g. ['pdf']
  acceptMimeTypes: string[];
  multiple: boolean;
  maxFileSizeMB: number;
  maxFiles?: number;
  popular?: boolean;
  recentlyAdded?: boolean;
  options: ToolOptionDef[];
  instructions: string[];
  limitations: string[];
  faqs: ToolFaq[];
  relatedSlugs: string[];
  keywords: string[];
}

export interface ConvertedOutput {
  id: string;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  blob: Blob;
  url: string;
  note?: string;
}

export interface ConversionResult {
  outputs: ConvertedOutput[];
  summary: string;
  sourceSizeBytes: number;
  outputSizeBytes: number;
  durationMs: number;
  warning?: string;
  previewText?: string;
  previewRows?: string[][];
}

export type ConversionStage = 'idle' | 'ready' | 'processing' | 'done' | 'error';

export type RouteMatch =
  | { type: 'home' }
  | { type: 'all-tools'; category?: ToolCategoryId }
  | { type: 'guides' }
  | { type: 'guide'; slug: string }
  | { type: 'privacy' }
  | { type: 'about' }
  | { type: 'terms' }
  | { type: 'contact' }
  | { type: 'hosting' }
  | { type: 'tool'; slug: string }
  | { type: 'not-found'; path: string };
