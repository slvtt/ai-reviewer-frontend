export type Severity = "CRITICAL" | "WARNING" | "SUGGESTION" | "PRAISE";

export interface Issue {
  severity: Severity;
  line?: number;
  code?: string;
  message: string;
  fix?: string;
}

export interface FileReview {
  path: string;
  issues: Issue[];
}

export interface ReviewStats {
  critical: number;
  warnings: number;
  suggestions: number;
  praises: number;
}

export interface ReviewResult {
  summary: string;
  score: number;
  stats: ReviewStats;
  files: FileReview[];
  generalComments: string[];
}

export interface DiffOptions {
  staged?: boolean;
  base?: string;
  from?: string;
  to?: string;
}

export interface ReviewConfig {
  model?: string;
  maxDiffLines?: number;
  skipPaths?: string[];
  outputDir?: string;
  autoSave?: boolean;
  rulesUrl?: string;
  extraGuides?: string[];
}

export interface ProjectContext {
  architecture?: string;
  rules?: string;
  extraGuides?: string;
  config: ReviewConfig;
}