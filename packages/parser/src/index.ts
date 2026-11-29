import path from "node:path";
import { PLATFORM_CONFIG, type SupportedLanguage } from "@tracekit/config";

export type ArchitecturalRole =
  | "entry_point"
  | "controller"
  | "service"
  | "middleware"
  | "model"
  | "repository"
  | "router"
  | "utility"
  | "config"
  | "component"
  | "test"
  | "documentation"
  | "module";

export interface ExtractedImport {
  rawSpecifier: string;
  resolvedPath: string | null;
  symbols: string[];
  isExternal: boolean;
  line: number;
}

export interface ExtractedSymbol {
  name: string;
  kind: "function" | "class" | "interface" | "type" | "variable" | "constant";
  isExported: boolean;
  startLine: number;
  endLine: number;
  docstring?: string;
}

export interface ParsedFileRecord {
  filePath: string;
  language: SupportedLanguage;
  linesOfCode: number;
  moduleId: string;
  subsystemId: string;
  role: ArchitecturalRole;
  isEntryPoint: boolean;
  entryPointReason?: string;
  imports: ExtractedImport[];
  exports: string[];
  symbols: ExtractedSymbol[];
  summaryShort: string;
}

/**
 * Strips comments and string literals carefully while preserving line numbers
 * so lexical/AST extraction never matches false imports inside comments.
 */
function stripCommentsPreservingLines(source: string, language: SupportedLanguage): string {
  if (language === "Python") {
    return source
      .replace(/#[^\r\n]*/g, "")
      .replace(/("""[\s\S]*?"""|'''[\s\S]*?''')/g, (match) =>
        match.replace(/[^\r\n]/g, " ")
      );
  }
  return source
    .replace(/\/\*[\s\S]*?\*\//g, (match) => match.replace(/[^\r\n]/g, " "))
    .replace(/\/\/[^\r\n]*/g, "");
}

export function detectLanguage(filePath: string): SupportedLanguage {
  const ext = path.extname(filePath).toLowerCase();
  const lang = PLATFORM_CONFIG.supportedExtensions[ext];
  return (lang as SupportedLanguage) || "Other";
}

export function inferArchitecturalRole(
  filePath: string,
  content: string
): { role: ArchitecturalRole; isEntryPoint: boolean; entryPointReason?: string } {
  const normalized = filePath.replace(/\\/g, "/").toLowerCase();
  const baseName = path.posix.basename(normalized);

  if (normalized.endsWith(".md")) {
    return { role: "documentation", isEntryPoint: false };
  }
  if (
    normalized.includes(".test.") ||
    normalized.includes(".spec.") ||
    normalized.startsWith("tests/") ||
    normalized.includes("/__tests__/")
  ) {
    return { role: "test", isEntryPoint: false };
  }

  // Entry point checks
  const entryFileNames = new Set([
    "main.ts",
    "main.js",
    "main.py",
    "server.ts",
    "server.js",
    "app.ts",
    "app.py",
    "index.ts",
    "index.js",
    "cli.ts",
    "cli.py",
  ]);
  const hasBootstrapCall =
    /app\.listen\(|createServer\(|uvicorn\.run\(|if\s+__name__\s*==\s*['"]__main__['"]|bootstrap\(/i.test(
      content
    );
  const isRootOrSrcEntry =
    entryFileNames.has(baseName) &&
    (normalized.split("/").length <= 2 ||
      normalized.startsWith("src/main.") ||
      normalized.startsWith("src/server.") ||
      normalized.startsWith("src/index.") ||
      normalized.startsWith("apps/"));

  if (hasBootstrapCall || isRootOrSrcEntry) {
    const reason = hasBootstrapCall
      ? "Contains application server/runtime bootstrap invocation"
      : `Canonical application entry file (${baseName})`;
    return { role: "entry_point", isEntryPoint: true, entryPointReason: reason };
  }

  if (normalized.includes("controller")) return { role: "controller", isEntryPoint: false };
  if (normalized.includes("middleware") || normalized.includes("guard"))
    return { role: "middleware", isEntryPoint: false };
  if (normalized.includes("route") || normalized.includes("router"))
    return { role: "router", isEntryPoint: false };
  if (normalized.includes("service") || normalized.includes("provider") || normalized.includes("gateway"))
    return { role: "service", isEntryPoint: false };
  if (normalized.includes("repo") || normalized.includes("database") || normalized.includes("store") || normalized.includes("db"))
    return { role: "repository", isEntryPoint: false };
  if (normalized.includes("model") || normalized.includes("schema") || normalized.includes("types") || normalized.includes("entity"))
    return { role: "model", isEntryPoint: false };
  if (normalized.includes("config") || normalized.endsWith(".json"))
    return { role: "config", isEntryPoint: false };
  if (normalized.endsWith(".tsx") || normalized.endsWith(".jsx") || normalized.includes("components/"))
    return { role: "component", isEntryPoint: false };
  if (normalized.includes("util") || normalized.includes("helper") || normalized.includes("lib/"))
    return { role: "utility", isEntryPoint: false };

  return { role: "module", isEntryPoint: false };
}

export function inferModuleAndSubsystem(filePath: string): {
  moduleId: string;
  subsystemId: string;
} {
  const normalized = filePath.replace(/\\/g, "/");
  const parts = normalized.split("/").filter(Boolean);

  let moduleId = "root";
  if (parts[0] === "src" && parts.length >= 3) {
    moduleId = parts[1];
  } else if ((parts[0] === "apps" || parts[0] === "packages" || parts[0] === "services") && parts.length >= 2) {
    moduleId = `${parts[0]}/${parts[1]}`;
  } else if (parts.length >= 2) {
    moduleId = parts[0];
  }

  const lowerMod = moduleId.toLowerCase();
  let subsystemId = "core-domain";
  if (lowerMod.includes("auth") || lowerMod.includes("security") || lowerMod.includes("jwt")) {
    subsystemId = "security-auth";
  } else if (lowerMod.includes("api") || lowerMod.includes("route") || lowerMod.includes("controller") || lowerMod.includes("gateway")) {
    subsystemId = "api-layer";
  } else if (lowerMod.includes("db") || lowerMod.includes("database") || lowerMod.includes("store") || lowerMod.includes("repo")) {
    subsystemId = "data-persistence";
  } else if (lowerMod.includes("ui") || lowerMod.includes("web") || lowerMod.includes("component") || lowerMod.includes("frontend")) {
    subsystemId = "presentation-ui";
  } else if (lowerMod.includes("config") || lowerMod.includes("util") || lowerMod.includes("common") || lowerMod.includes("shared")) {
    subsystemId = "shared-infrastructure";
  }

  return { moduleId, subsystemId };
}

/**
 * Resolves a relative or module import specifier against the known repository file set.
 */
export function resolveImportSpecifier(
  importerFilePath: string,
  rawSpecifier: string,
  allFileSet: Set<string>
): { resolvedPath: string | null; isExternal: boolean } {
  const trimmed = rawSpecifier.trim();

  // TypeScript/JavaScript relative imports
  if (trimmed.startsWith(".")) {
    const importerDir = path.posix.dirname(importerFilePath.replace(/\\/g, "/"));
    const joined = path.posix.normalize(path.posix.join(importerDir, trimmed));
    const stripJsExt = joined.replace(/\.(js|jsx|mjs|cjs)$/, "");

    const candidates = [
      joined,
      stripJsExt + ".ts",
      stripJsExt + ".tsx",
      stripJsExt + ".js",
      stripJsExt + ".jsx",
      joined + ".ts",
      joined + ".tsx",
      joined + ".js",
      joined + ".jsx",
      joined + ".py",
      joined + ".json",
      path.posix.join(joined, "index.ts"),
      path.posix.join(joined, "index.tsx"),
      path.posix.join(joined, "index.js"),
      path.posix.join(joined, "__init__.py"),
    ];

    for (const candidate of candidates) {
      if (allFileSet.has(candidate)) {
        return { resolvedPath: candidate, isExternal: false };
      }
    }
    return { resolvedPath: null, isExternal: false };
  }

  // Workspace alias e.g. @/auth/auth.service or src/auth/auth.service
  if (trimmed.startsWith("@/") || trimmed.startsWith("src/")) {
    const clean = trimmed.startsWith("@/")
      ? "src/" + trimmed.slice(2)
      : trimmed;
    const candidates = [
      clean,
      `${clean}.ts`,
      `${clean}.tsx`,
      `${clean}.js`,
      `${clean}.py`,
      `${clean}/index.ts`,
      `${clean}/__init__.py`,
    ];
    for (const candidate of candidates) {
      if (allFileSet.has(candidate)) {
        return { resolvedPath: candidate, isExternal: false };
      }
    }
  }

  // Python dotted module path e.g. services.auth.user_service or app.database
  if (/^[a-zA-Z_][a-zA-Z0-9_.]*$/.test(trimmed)) {
    const slashPath = trimmed.replace(/\./g, "/");
    const importerDir = path.posix.dirname(importerFilePath.replace(/\\/g, "/"));
    const candidates = [
      `${slashPath}.py`,
      `${slashPath}/__init__.py`,
      `src/${slashPath}.py`,
      `${importerDir}/${slashPath}.py`,
    ];
    for (const candidate of candidates) {
      const norm = path.posix.normalize(candidate);
      if (allFileSet.has(norm)) {
        return { resolvedPath: norm, isExternal: false };
      }
    }
  }

  return { resolvedPath: null, isExternal: true };
}

/**
 * Extracts imports, exports, and symbols from TypeScript, JavaScript, or Python source code.
 */
export function parseSourceFile(
  filePath: string,
  content: string,
  allFileSet: Set<string>
): ParsedFileRecord {
  const normalizedPath = filePath.replace(/\\/g, "/");
  const language = detectLanguage(normalizedPath);
  const lines = content.split(/\r?\n/);
  const cleaned = stripCommentsPreservingLines(content, language);
  const cleanedLines = cleaned.split(/\r?\n/);

  const imports: ExtractedImport[] = [];
  const exportsSet = new Set<string>();
  const symbols: ExtractedSymbol[] = [];

  if (language === "TypeScript" || language === "JavaScript") {
    // Match multi-line and single-line ES module imports + dynamic import() + require()
    const importRegex =
      /\bimport\s+(?:type\s+)?(?:([A-Za-z0-9_$,\s*{}]+?)\s+from\s+)?['"]([^'"\r\n]+)['"]|\brequire\s*\(\s*['"]([^'"\r\n]+)['"]\s*\)|\bexport\s+(?:\*|\{[A-Za-z0-9_$,\s*]+\})\s+from\s+['"]([^'"\r\n]+)['"]/g;
    let match: RegExpExecArray | null;
    while ((match = importRegex.exec(cleaned)) !== null) {
      const clause = (match[1] || "").trim();
      const specifier = match[2] || match[3] || match[4];
      if (!specifier) continue;
      const lineNum = cleaned.slice(0, match.index).split(/\r?\n/).length;
      const extractedSymbols: string[] = [];
      if (clause) {
        const cleanedClause = clause.replace(/[{}*]/g, " ").replace(/\bas\s+\w+/g, "");
        for (const token of cleanedClause.split(",")) {
          const sym = token.trim();
          if (sym && /^[A-Za-z_$][\w$]*$/.test(sym)) {
            extractedSymbols.push(sym);
          }
        }
      }
      const { resolvedPath, isExternal } = resolveImportSpecifier(
        normalizedPath,
        specifier,
        allFileSet
      );
      imports.push({
        rawSpecifier: specifier,
        resolvedPath,
        symbols: extractedSymbols,
        isExternal,
        line: lineNum,
      });
    }

    // Extract exported and internal functions, classes, interfaces, types, constants
    cleanedLines.forEach((line, idx) => {
      const lineNumber = idx + 1;
      const fnMatch =
        /^\s*(export\s+)?(?:default\s+)?(?:async\s+)?function\s+([A-Za-z_$][\w$]*)/.exec(
          line
        );
      if (fnMatch) {
        const isExp = Boolean(fnMatch[1]);
        const name = fnMatch[2];
        if (isExp) exportsSet.add(name);
        symbols.push({
          name,
          kind: "function",
          isExported: isExp,
          startLine: lineNumber,
          endLine: Math.min(lines.length, lineNumber + 25),
        });
      }

      const classMatch =
        /^\s*(export\s+)?(?:default\s+)?(?:abstract\s+)?class\s+([A-Za-z_$][\w$]*)/.exec(
          line
        );
      if (classMatch) {
        const isExp = Boolean(classMatch[1]);
        const name = classMatch[2];
        if (isExp) exportsSet.add(name);
        symbols.push({
          name,
          kind: "class",
          isExported: isExp,
          startLine: lineNumber,
          endLine: Math.min(lines.length, lineNumber + 40),
        });
      }

      const ifaceMatch =
        /^\s*(export\s+)?(interface|type)\s+([A-Za-z_$][\w$]*)/.exec(line);
      if (ifaceMatch) {
        const isExp = Boolean(ifaceMatch[1]);
        const kind = ifaceMatch[2] === "interface" ? "interface" : "type";
        const name = ifaceMatch[3];
        if (isExp) exportsSet.add(name);
        symbols.push({
          name,
          kind,
          isExported: isExp,
          startLine: lineNumber,
          endLine: Math.min(lines.length, lineNumber + 15),
        });
      }

      const constMatch =
        /^\s*(export\s+)(?:const|let|var)\s+([A-Za-z_$][\w$]*)/.exec(line);
      if (constMatch) {
        const name = constMatch[2];
        exportsSet.add(name);
        symbols.push({
          name,
          kind: "constant",
          isExported: true,
          startLine: lineNumber,
          endLine: Math.min(lines.length, lineNumber + 15),
        });
      }
    });
  } else if (language === "Python") {
    cleanedLines.forEach((line, idx) => {
      const lineNumber = idx + 1;
      const fromImport = /^\s*from\s+([.\w]+)\s+import\s+(.+)$/.exec(line);
      if (fromImport) {
        const rawMod = fromImport[1];
        const rawSyms = fromImport[2]
          .replace(/[()]/g, "")
          .split(",")
          .map((s) => s.trim().split(/\s+as\s+/)[0].trim())
          .filter(Boolean);

        // Convert Python relative dots e.g. ".database" -> "./database"
        let normalizedSpecifier = rawMod;
        if (rawMod.startsWith(".")) {
          const dotMatch = /^(\.+)(.*)$/.exec(rawMod);
          if (dotMatch) {
            const dots = dotMatch[1].length;
            const rest = dotMatch[2].replace(/\./g, "/");
            const prefix = dots === 1 ? "./" : "../".repeat(dots - 1);
            normalizedSpecifier = prefix + rest;
          }
        }
        const { resolvedPath, isExternal } = resolveImportSpecifier(
          normalizedPath,
          normalizedSpecifier,
          allFileSet
        );
        // Also check if `from pkg import submodule` points to a file
        let finalResolved = resolvedPath;
        let finalExternal = isExternal;
        if (!finalResolved && rawSyms.length === 1) {
          const subCheck = resolveImportSpecifier(
            normalizedPath,
            `${normalizedSpecifier}/${rawSyms[0]}`,
            allFileSet
          );
          if (subCheck.resolvedPath) {
            finalResolved = subCheck.resolvedPath;
            finalExternal = false;
          }
        }
        imports.push({
          rawSpecifier: rawMod,
          resolvedPath: finalResolved,
          symbols: rawSyms,
          isExternal: finalExternal,
          line: lineNumber,
        });
      } else {
        const directImport = /^\s*import\s+([A-Za-z0-9_.,\s]+)$/.exec(line);
        if (directImport) {
          for (const part of directImport[1].split(",")) {
            const modName = part.trim().split(/\s+as\s+/)[0].trim();
            if (!modName) continue;
            const { resolvedPath, isExternal } = resolveImportSpecifier(
              normalizedPath,
              modName,
              allFileSet
            );
            imports.push({
              rawSpecifier: modName,
              resolvedPath,
              symbols: [],
              isExternal,
              line: lineNumber,
            });
          }
        }
      }

      const pyClass = /^\s*class\s+([A-Za-z_]\w*)/.exec(line);
      if (pyClass) {
        const name = pyClass[1];
        const isPublic = !name.startsWith("_");
        if (isPublic) exportsSet.add(name);
        symbols.push({
          name,
          kind: "class",
          isExported: isPublic,
          startLine: lineNumber,
          endLine: Math.min(lines.length, lineNumber + 35),
        });
      }

      const pyDef = /^\s*(?:async\s+)?def\s+([A-Za-z_]\w*)/.exec(line);
      if (pyDef) {
        const name = pyDef[1];
        const isPublic = !name.startsWith("_");
        if (isPublic) exportsSet.add(name);
        symbols.push({
          name,
          kind: "function",
          isExported: isPublic,
          startLine: lineNumber,
          endLine: Math.min(lines.length, lineNumber + 25),
        });
      }
    });
  }

  const { role, isEntryPoint, entryPointReason } = inferArchitecturalRole(
    normalizedPath,
    content
  );
  const { moduleId, subsystemId } = inferModuleAndSubsystem(normalizedPath);
  const exportsList = Array.from(exportsSet);
  const internalImports = imports.filter((i) => i.resolvedPath !== null);

  const summaryShort = buildFileSummaryShort(
    normalizedPath,
    role,
    moduleId,
    exportsList,
    internalImports.length
  );

  return {
    filePath: normalizedPath,
    language,
    linesOfCode: lines.length,
    moduleId,
    subsystemId,
    role,
    isEntryPoint,
    entryPointReason,
    imports,
    exports: exportsList,
    symbols,
    summaryShort,
  };
}

function buildFileSummaryShort(
  filePath: string,
  role: ArchitecturalRole,
  moduleId: string,
  exportsList: string[],
  internalImportCount: number
): string {
  const base = path.posix.basename(filePath);
  const exportedPreview =
    exportsList.length > 0
      ? ` exporting ${exportsList.slice(0, 4).join(", ")}`
      : "";
  return `${base} acts as a ${role.replace("_", " ")} in the '${moduleId}' module${exportedPreview} with ${internalImportCount} resolved internal dependencies.`;
}
