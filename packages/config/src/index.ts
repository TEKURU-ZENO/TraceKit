export const PLATFORM_CONFIG = {
  name: "Tracekit",
  tagline: "AI Codebase Intelligence & Whole-Codebase Understanding Platform",
  version: "1.0.0",
  limits: {
    maxFileSizeBytes: 512 * 1024, // 512 KB per file
    maxRepositoryFiles: 2500,
    maxCloneTimeoutMs: 60_000,
    maxTraversalDepth: 15,
    topKRetrieval: 5,
  },
  ignoredDirectories: [
    ".git",
    "node_modules",
    ".next",
    ".turbo",
    "dist",
    "build",
    "out",
    "coverage",
    "__pycache__",
    ".pytest_cache",
    ".venv",
    "venv",
    "env",
    ".idea",
    ".vscode",
    "storage",
  ],
  ignoredFilePatterns: [
    /^\.env(\..+)?$/i,
    /\.(pem|key|crt|p12|pfx|sqlite|db|pyc|pyo|so|dll|dylib|exe|bin|png|jpg|jpeg|gif|webp|ico|svg|woff|woff2|ttf|eot|mp4|mp3|zip|tar|gz|lock)$/i,
    /^pnpm-lock\.yaml$/i,
    /^package-lock\.json$/i,
    /^yarn\.lock$/i,
    /^poetry\.lock$/i,
    /^uv\.lock$/i,
  ],
  supportedExtensions: {
    ".ts": "TypeScript",
    ".tsx": "TypeScript",
    ".js": "JavaScript",
    ".jsx": "JavaScript",
    ".mjs": "JavaScript",
    ".cjs": "JavaScript",
    ".py": "Python",
    ".json": "JSON",
    ".md": "Markdown",
  } as Record<string, string>,
  defaultDemoAnalysisId: "tracekit-reference-architecture_9f8e7d6",
} as const;

export type SupportedLanguage =
  | "TypeScript"
  | "JavaScript"
  | "Python"
  | "JSON"
  | "Markdown"
  | "Other";
