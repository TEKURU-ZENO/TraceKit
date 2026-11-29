import crypto from "node:crypto";
import path from "node:path";
import { PLATFORM_CONFIG } from "@tracekit/config";

const GITHUB_HTTPS_REGEX =
  /^https:\/\/github\.com\/([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+?)(\.git)?\/?$/;

export interface ValidatedGitHubUrl {
  valid: boolean;
  normalizedUrl?: string;
  owner?: string;
  repo?: string;
  error?: string;
}

/**
 * Strictly validates that a repository URL is a public GitHub HTTPS URL.
 * Rejects ssh://, file://, git://, internal IPs, and query/fragment injection.
 */
export function validateGitHubUrl(rawUrl: string): ValidatedGitHubUrl {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { valid: false, error: "Repository URL cannot be empty." };
  }
  if (trimmed.includes("..") || trimmed.includes("@") || trimmed.includes("?")) {
    return {
      valid: false,
      error: "URL contains disallowed characters or query parameters.",
    };
  }
  const match = GITHUB_HTTPS_REGEX.exec(trimmed);
  if (!match) {
    return {
      valid: false,
      error:
        "Only public GitHub HTTPS URLs (https://github.com/<owner>/<repo>) are allowed.",
    };
  }
  const [, owner, repo] = match;
  if (owner === "." || owner === ".." || repo === "." || repo === "..") {
    return { valid: false, error: "Invalid owner or repository name." };
  }
  return {
    valid: true,
    owner,
    repo,
    normalizedUrl: `https://github.com/${owner}/${repo}.git`,
  };
}

/**
 * Verifies that a target file path stays strictly inside the canonical repository root.
 */
export function isPathInsideRoot(rootDir: string, candidatePath: string): boolean {
  const resolvedRoot = path.resolve(rootDir);
  const resolvedCandidate = path.resolve(resolvedRoot, candidatePath);
  if (resolvedCandidate === resolvedRoot) return true;
  const relative = path.relative(resolvedRoot, resolvedCandidate);
  return (
    Boolean(relative) &&
    !relative.startsWith("..") &&
    !path.isAbsolute(relative)
  );
}

/**
 * Generates a deterministic repository analysis ID from repo identifier and commit SHA.
 */
export function createAnalysisId(sourceIdentifier: string, commitSha: string): string {
  const cleanSource = sourceIdentifier
    .replace(/^https?:\/\/github\.com\//i, "")
    .replace(/\.git$/i, "")
    .replace(/[^a-zA-Z0-9_-]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .toLowerCase()
    .slice(0, 42);
  const shortHash = crypto
    .createHash("sha256")
    .update(sourceIdentifier)
    .digest("hex")
    .slice(0, 6);
  const cleanSha = (commitSha || "head").replace(/[^a-zA-Z0-9]/g, "").slice(0, 7);
  return `${cleanSource || "repo"}-${shortHash}_${cleanSha || "head"}`;
}

const SECRET_PATTERNS: Array<{ pattern: RegExp; replacement: string }> = [
  { pattern: /\bsk-[A-Za-z0-9_-]{20,}\b/g, replacement: "[REDACTED_OPENAI_KEY]" },
  { pattern: /\bgh[pousr]_[A-Za-z0-9]{20,}\b/g, replacement: "[REDACTED_GITHUB_TOKEN]" },
  { pattern: /\bAKIA[0-9A-Z]{16}\b/g, replacement: "[REDACTED_AWS_KEY]" },
  {
    pattern: /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/g,
    replacement: "[REDACTED_PRIVATE_KEY]",
  },
  {
    pattern: /((?:password|secret|jwt_secret)\s*[:=]\s*["'])([^"'\r\n]{8,})(["'])/gi,
    replacement: "$1[REDACTED_SECRET]$3",
  },
];

/**
 * Redacts credentials, tokens, and private keys from source code snippets before indexing or prompting.
 */
export function redactSecrets(content: string): string {
  let sanitized = content;
  for (const { pattern, replacement } of SECRET_PATTERNS) {
    sanitized = sanitized.replace(pattern, replacement);
  }
  return sanitized;
}

/**
 * Checks whether a relative path should be ignored during repository ingestion.
 */
export function shouldIgnorePath(relativePath: string): boolean {
  const normalized = relativePath.replace(/\\/g, "/");
  const segments = normalized.split("/");
  for (const segment of segments.slice(0, -1)) {
    if (
      (PLATFORM_CONFIG.ignoredDirectories as readonly string[]).includes(segment)
    ) {
      return true;
    }
  }
  const baseName = segments[segments.length - 1] || "";
  for (const regex of PLATFORM_CONFIG.ignoredFilePatterns) {
    if (regex.test(baseName)) {
      return true;
    }
  }
  return false;
}
