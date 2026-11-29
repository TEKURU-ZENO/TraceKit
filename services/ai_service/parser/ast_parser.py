"""AST & Structural Parser Engine for Python, TypeScript, JavaScript, JSON, and Markdown."""
from __future__ import annotations

import ast
import os
import posixpath
import re
from pathlib import PurePosixPath
from typing import Any, Dict, List, Optional, Set, Tuple

IGNORED_DIRS: Set[str] = {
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
}

IGNORED_FILE_REGEXES = [
    re.compile(r"^\.env(\..+)?$", re.IGNORECASE),
    re.compile(
        r"\.(pem|key|crt|p12|pfx|sqlite|db|pyc|pyo|so|dll|dylib|exe|bin|png|jpg|jpeg|gif|webp|ico|svg|woff|woff2|ttf|eot|mp4|mp3|zip|tar|gz|lock)$",
        re.IGNORECASE,
    ),
    re.compile(r"^(pnpm-lock\.yaml|package-lock\.json|yarn\.lock|poetry\.lock|uv\.lock)$", re.IGNORECASE),
]

SUPPORTED_EXTENSIONS: Dict[str, str] = {
    ".ts": "TypeScript",
    ".tsx": "TypeScript",
    ".js": "JavaScript",
    ".jsx": "JavaScript",
    ".mjs": "JavaScript",
    ".cjs": "JavaScript",
    ".py": "Python",
    ".json": "JSON",
    ".md": "Markdown",
}

SECRET_PATTERNS: List[Tuple[re.Pattern, str]] = [
    (re.compile(r"\bsk-[A-Za-z0-9_-]{20,}\b"), "[REDACTED_OPENAI_KEY]"),
    (re.compile(r"\bgh[pousr]_[A-Za-z0-9]{20,}\b"), "[REDACTED_GITHUB_TOKEN]"),
    (re.compile(r"\bAKIA[0-9A-Z]{16}\b"), "[REDACTED_AWS_KEY]"),
    (
        re.compile(r"-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----"),
        "[REDACTED_PRIVATE_KEY]",
    ),
    (
        re.compile(
            r"((?:password|secret|jwt_secret)\s*[:=]\s*[\"'])([^\"'\r\n]{8,})([\"'])",
            re.IGNORECASE,
        ),
        r"\1[REDACTED_SECRET]\3",
    ),
]


def redact_secrets(text: str) -> str:
    sanitized = text
    for pattern, replacement in SECRET_PATTERNS:
        sanitized = pattern.sub(replacement, sanitized)
    return sanitized


def should_ignore_file(rel_path: str) -> bool:
    norm = rel_path.replace("\\", "/")
    parts = [p for p in norm.split("/") if p]
    for directory in parts[:-1]:
        if directory in IGNORED_DIRS:
            return True
    base = parts[-1] if parts else ""
    for pattern in IGNORED_FILE_REGEXES:
        if pattern.search(base):
            return True
    ext = os.path.splitext(base)[1].lower()
    return ext not in SUPPORTED_EXTENSIONS


def detect_language(file_path: str) -> str:
    ext = os.path.splitext(file_path)[1].lower()
    return SUPPORTED_EXTENSIONS.get(ext, "Other")


def discover_repository_files(
    root_dir: str,
    max_files: int = 2500,
    max_file_size_bytes: int = 512 * 1024,
) -> Dict[str, str]:
    """Discovers and reads valid source files inside root_dir with symlink & path-traversal protection."""
    real_root = os.path.realpath(root_dir)
    discovered: Dict[str, str] = {}

    for current_root, dirs, files in os.walk(real_root, topdown=True, followlinks=False):
        # Filter ignored directories in-place
        dirs[:] = sorted([d for d in dirs if d not in IGNORED_DIRS and not d.startswith(".git")])
        for fname in sorted(files):
            if len(discovered) >= max_files:
                break
            full_path = os.path.join(current_root, fname)
            if os.path.islink(full_path):
                continue
            real_file = os.path.realpath(full_path)
            if not real_file.startswith(real_root):
                continue
            rel_path = os.path.relpath(real_file, real_root).replace("\\", "/")
            if should_ignore_file(rel_path):
                continue
            try:
                size = os.path.getsize(real_file)
                if size > max_file_size_bytes:
                    continue
                with open(real_file, "r", encoding="utf-8", errors="replace") as f:
                    raw_content = f.read()
                discovered[rel_path] = redact_secrets(raw_content)
            except OSError:
                continue
    return discovered


def infer_role_and_entry_point(file_path: str, content: str) -> Tuple[str, bool, Optional[str]]:
    norm = file_path.replace("\\", "/").lower()
    base = posixpath.basename(norm)

    if norm.endswith(".md"):
        return ("documentation", False, None)
    if ".test." in norm or ".spec." in norm or norm.startswith("tests/") or "/__tests__/" in norm:
        return ("test", False, None)

    entry_names = {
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
    }
    has_bootstrap = bool(
        re.search(
            r"app\.listen\(|createServer\(|uvicorn\.run\(|if\s+__name__\s*==\s*['\"]__main__['\"]|bootstrap\(",
            content,
        )
    )
    depth = len([p for p in norm.split("/") if p])
    is_canonical_entry = base in entry_names and (
        depth <= 2
        or norm.startswith("src/main.")
        or norm.startswith("src/server.")
        or norm.startswith("src/index.")
        or norm.startswith("apps/")
    )

    if has_bootstrap or is_canonical_entry:
        reason = (
            "Contains server or runtime bootstrap invocation"
            if has_bootstrap
            else f"Canonical application entry module ({base})"
        )
        return ("entry_point", True, reason)

    if "controller" in norm:
        return ("controller", False, None)
    if "middleware" in norm or "guard" in norm:
        return ("middleware", False, None)
    if "route" in norm or "router" in norm:
        return ("router", False, None)
    if "service" in norm or "provider" in norm or "gateway" in norm:
        return ("service", False, None)
    if "repo" in norm or "database" in norm or "store" in norm or "/db" in norm:
        return ("repository", False, None)
    if "model" in norm or "schema" in norm or "types" in norm or "entity" in norm:
        return ("model", False, None)
    if "config" in norm or norm.endswith(".json"):
        return ("config", False, None)
    if norm.endswith(".tsx") or norm.endswith(".jsx") or "components/" in norm:
        return ("component", False, None)
    if "util" in norm or "helper" in norm or "lib/" in norm:
        return ("utility", False, None)

    return ("module", False, None)


def infer_module_and_subsystem(file_path: str) -> Tuple[str, str]:
    norm = file_path.replace("\\", "/")
    parts = [p for p in norm.split("/") if p]

    module_id = "root"
    if len(parts) >= 3 and parts[0] == "src":
        module_id = parts[1]
    elif len(parts) >= 2 and parts[0] in ("apps", "packages", "services"):
        module_id = f"{parts[0]}/{parts[1]}"
    elif len(parts) >= 2:
        module_id = parts[0]

    low = module_id.lower()
    if any(k in low for k in ("auth", "security", "jwt", "session")):
        subsystem_id = "security-auth"
    elif any(k in low for k in ("api", "route", "controller", "gateway")):
        subsystem_id = "api-layer"
    elif any(k in low for k in ("db", "database", "store", "repo", "prisma")):
        subsystem_id = "data-persistence"
    elif any(k in low for k in ("ui", "web", "component", "frontend", "view")):
        subsystem_id = "presentation-ui"
    elif any(k in low for k in ("config", "util", "common", "shared")):
        subsystem_id = "shared-infrastructure"
    else:
        subsystem_id = "core-domain"

    return (module_id, subsystem_id)


def resolve_import_specifier(
    importer_path: str,
    raw_specifier: str,
    all_files: Set[str],
) -> Tuple[Optional[str], bool]:
    spec = raw_specifier.strip()
    if not spec:
        return (None, True)

    importer_dir = posixpath.dirname(importer_path.replace("\\", "/"))

    # 1. Relative import (./ or ../)
    if spec.startswith("."):
        joined = posixpath.normpath(posixpath.join(importer_dir, spec))
        stripped_js = re.sub(r"\.(js|jsx|mjs|cjs)$", "", joined)
        candidates = [
            joined,
            f"{stripped_js}.ts",
            f"{stripped_js}.tsx",
            f"{stripped_js}.js",
            f"{stripped_js}.jsx",
            f"{joined}.ts",
            f"{joined}.tsx",
            f"{joined}.js",
            f"{joined}.jsx",
            f"{joined}.py",
            f"{joined}.json",
            posixpath.join(joined, "index.ts"),
            posixpath.join(joined, "index.tsx"),
            posixpath.join(joined, "index.js"),
            posixpath.join(joined, "__init__.py"),
        ]
        for cand in candidates:
            norm_c = posixpath.normpath(cand)
            if norm_c in all_files:
                return (norm_c, False)
        return (None, False)

    # 2. Workspace or @/ alias
    if spec.startswith("@/") or spec.startswith("src/"):
        clean = "src/" + spec[2:] if spec.startswith("@/") else spec
        candidates = [
            clean,
            f"{clean}.ts",
            f"{clean}.tsx",
            f"{clean}.js",
            f"{clean}.py",
            f"{clean}/index.ts",
            f"{clean}/__init__.py",
        ]
        for cand in candidates:
            norm_c = posixpath.normpath(cand)
            if norm_c in all_files:
                return (norm_c, False)

    # 3. Monorepo package alias @tracekit/<pkg>
    if spec.startswith("@tracekit/"):
        pkg_name = spec.split("/")[1]
        cand = f"packages/{pkg_name}/src/index.ts"
        if cand in all_files:
            return (cand, False)

    # 4. Python dotted path (including src/<package>/... layout)
    if re.match(r"^[A-Za-z_][A-Za-z0-9_.]*$", spec):
        slash_path = spec.replace(".", "/")
        candidates = [
            f"{slash_path}.py",
            f"{slash_path}/__init__.py",
            f"src/{slash_path}.py",
            f"src/{slash_path}/__init__.py",
            posixpath.normpath(posixpath.join(importer_dir, f"{slash_path}.py")),
            posixpath.normpath(posixpath.join(importer_dir, slash_path, "__init__.py")),
        ]
        for cand in candidates:
            if cand in all_files:
                return (cand, False)

    return (None, True)


def _strip_ts_comments_preserving_lines(source: str) -> str:
    def _blank_block(match: re.Match) -> str:
        return re.sub(r"[^\r\n]", " ", match.group(0))

    no_block = re.sub(r"/\*[\s\S]*?\*/", _blank_block, source)
    return re.sub(r"//[^\r\n]*", "", no_block)


def _parse_python_ast(
    file_path: str,
    content: str,
    all_files: Set[str],
) -> Tuple[List[Dict[str, Any]], List[str], List[Dict[str, Any]], Optional[str]]:
    """Uses Python's native `ast` module for exact Python dependency and symbol extraction."""
    imports: List[Dict[str, Any]] = []
    exports: List[str] = []
    symbols: List[Dict[str, Any]] = []
    module_doc: Optional[str] = None

    try:
        tree = ast.parse(content, filename=file_path)
        module_doc = ast.get_docstring(tree)
    except SyntaxError:
        return (imports, exports, symbols, None)

    for node in ast.iter_child_nodes(tree):
        if isinstance(node, ast.Import):
            for alias in node.names:
                resolved, is_ext = resolve_import_specifier(file_path, alias.name, all_files)
                imports.append(
                    {
                        "raw_specifier": alias.name,
                        "resolved_path": resolved,
                        "symbols": [alias.asname or alias.name.split(".")[-1]],
                        "is_external": is_ext,
                        "line": getattr(node, "lineno", 1),
                    }
                )
        elif isinstance(node, ast.ImportFrom):
            level = node.level or 0
            mod_name = node.module or ""
            imported_syms = [a.name for a in node.names if a.name != "*"]
            if level > 0:
                prefix = "./" if level == 1 else "../" * (level - 1)
                raw_spec = prefix + mod_name.replace(".", "/")
            else:
                raw_spec = mod_name

            resolved, is_ext = resolve_import_specifier(file_path, raw_spec, all_files)
            # Check if `from pkg import submodule_a, submodule_b` points to submodule files in the package
            sub_resolved_any = False
            for sym_name in imported_syms:
                if raw_spec.startswith("."):
                    sub_spec = f"{raw_spec.rstrip('/')}/{sym_name}" if raw_spec else f"./{sym_name}"
                else:
                    sub_spec = f"{raw_spec}.{sym_name}" if raw_spec else sym_name
                sub_res, sub_ext = resolve_import_specifier(file_path, sub_spec, all_files)
                if sub_res is not None and sub_res != resolved:
                    sub_resolved_any = True
                    imports.append(
                        {
                            "raw_specifier": f"{('.' * level) + mod_name if level else mod_name}.{sym_name}",
                            "resolved_path": sub_res,
                            "symbols": [sym_name],
                            "is_external": sub_ext,
                            "line": getattr(node, "lineno", 1),
                        }
                    )

            if not sub_resolved_any or resolved is not None:
                imports.append(
                    {
                        "raw_specifier": ("." * level) + mod_name if level else mod_name,
                        "resolved_path": resolved,
                        "symbols": imported_syms,
                        "is_external": is_ext,
                        "line": getattr(node, "lineno", 1),
                    }
                )
        elif isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)):
            is_public = not node.name.startswith("_")
            if is_public:
                exports.append(node.name)
            symbols.append(
                {
                    "name": node.name,
                    "kind": "function",
                    "is_exported": is_public,
                    "start_line": node.lineno,
                    "end_line": getattr(node, "end_lineno", node.lineno + 15),
                    "docstring": ast.get_docstring(node) or "",
                }
            )
        elif isinstance(node, ast.ClassDef):
            is_public = not node.name.startswith("_")
            if is_public:
                exports.append(node.name)
            symbols.append(
                {
                    "name": node.name,
                    "kind": "class",
                    "is_exported": is_public,
                    "start_line": node.lineno,
                    "end_line": getattr(node, "end_lineno", node.lineno + 30),
                    "docstring": ast.get_docstring(node) or "",
                }
            )

    return (imports, exports, symbols, module_doc)


def _parse_ts_js_ast(
    file_path: str,
    content: str,
    all_files: Set[str],
) -> Tuple[List[Dict[str, Any]], List[str], List[Dict[str, Any]], Optional[str]]:
    """Extracts imports, re-exports, and symbol spans from TypeScript/JavaScript source code."""
    imports: List[Dict[str, Any]] = []
    exports_set: Set[str] = set()
    symbols: List[Dict[str, Any]] = []

    # Check leading JSDoc comment for file docstring
    leading_doc_match = re.match(r"^\s*/\*\*([\s\S]*?)\*/", content)
    module_doc: Optional[str] = None
    if leading_doc_match:
        raw_doc = leading_doc_match.group(1)
        cleaned_doc = " ".join(
            line.strip().lstrip("*").strip()
            for line in raw_doc.splitlines()
            if line.strip().lstrip("*").strip()
        )
        module_doc = cleaned_doc[:240] if cleaned_doc else None

    cleaned = _strip_ts_comments_preserving_lines(content)
    lines = content.splitlines()
    cleaned_lines = cleaned.splitlines()

    import_pattern = re.compile(
        r"\bimport\s+(?:type\s+)?(?:([A-Za-z0-9_$,\s*{}]+?)\s+from\s+)?['\"]([^'\"\r\n]+)['\"]"
        r"|\brequire\s*\(\s*['\"]([^'\"\r\n]+)['\"]\s*\)"
        r"|\bexport\s+(?:\*|\{[A-Za-z0-9_$,\s*]+\})\s+from\s+['\"]([^'\"\r\n]+)['\"]"
    )

    for match in import_pattern.finditer(cleaned):
        clause = (match.group(1) or "").strip()
        specifier = match.group(2) or match.group(3) or match.group(4)
        if not specifier:
            continue
        line_num = cleaned[: match.start()].count("\n") + 1
        syms: List[str] = []
        if clause and "\n\n" not in clause and len(clause) < 300:
            clean_clause = re.sub(r"[{}*]", " ", clause)
            clean_clause = re.sub(r"\bas\s+\w+", "", clean_clause)
            for tok in clean_clause.split(","):
                s = tok.strip()
                if s and re.match(r"^[A-Za-z_$][\w$]*$", s):
                    syms.append(s)

        resolved, is_ext = resolve_import_specifier(file_path, specifier, all_files)
        imports.append(
            {
                "raw_specifier": specifier,
                "resolved_path": resolved,
                "symbols": syms,
                "is_external": is_ext,
                "line": line_num,
            }
        )

    total_lines = max(1, len(lines))
    for idx, line in enumerate(cleaned_lines):
        lineno = idx + 1
        fn_m = re.match(r"^\s*(export\s+)?(?:default\s+)?(?:async\s+)?function\s+([A-Za-z_$][\w$]*)", line)
        if fn_m:
            is_exp = bool(fn_m.group(1))
            name = fn_m.group(2)
            if is_exp:
                exports_set.add(name)
            symbols.append(
                {
                    "name": name,
                    "kind": "function",
                    "is_exported": is_exp,
                    "start_line": lineno,
                    "end_line": min(total_lines, lineno + 25),
                    "docstring": "",
                }
            )
            continue

        cls_m = re.match(r"^\s*(export\s+)?(?:default\s+)?(?:abstract\s+)?class\s+([A-Za-z_$][\w$]*)", line)
        if cls_m:
            is_exp = bool(cls_m.group(1))
            name = cls_m.group(2)
            if is_exp:
                exports_set.add(name)
            symbols.append(
                {
                    "name": name,
                    "kind": "class",
                    "is_exported": is_exp,
                    "start_line": lineno,
                    "end_line": min(total_lines, lineno + 40),
                    "docstring": "",
                }
            )
            continue

        iface_m = re.match(r"^\s*(export\s+)?(interface|type)\s+([A-Za-z_$][\w$]*)", line)
        if iface_m:
            is_exp = bool(iface_m.group(1))
            kind = iface_m.group(2)
            name = iface_m.group(3)
            if is_exp:
                exports_set.add(name)
            symbols.append(
                {
                    "name": name,
                    "kind": kind,
                    "is_exported": is_exp,
                    "start_line": lineno,
                    "end_line": min(total_lines, lineno + 18),
                    "docstring": "",
                }
            )
            continue

        const_m = re.match(r"^\s*(export\s+)(?:const|let|var)\s+([A-Za-z_$][\w$]*)", line)
        if const_m:
            name = const_m.group(2)
            exports_set.add(name)
            symbols.append(
                {
                    "name": name,
                    "kind": "constant",
                    "is_exported": True,
                    "start_line": lineno,
                    "end_line": min(total_lines, lineno + 16),
                    "docstring": "",
                }
            )

    return (imports, sorted(exports_set), symbols, module_doc)


def parse_repository_files(file_map: Dict[str, str]) -> List[Dict[str, Any]]:
    """Parses all discovered files in a repository into structured AST records."""
    all_files = set(file_map.keys())
    parsed_records: List[Dict[str, Any]] = []

    for file_path in sorted(all_files):
        content = file_map[file_path]
        language = detect_language(file_path)
        lines_of_code = max(1, len(content.splitlines()))
        role, is_entry, entry_reason = infer_role_and_entry_point(file_path, content)
        module_id, subsystem_id = infer_module_and_subsystem(file_path)

        if language == "Python":
            imports, exports, symbols, doc = _parse_python_ast(file_path, content, all_files)
        elif language in ("TypeScript", "JavaScript"):
            imports, exports, symbols, doc = _parse_ts_js_ast(file_path, content, all_files)
        else:
            imports, exports, symbols, doc = ([], [], [], None)

        internal_deps = [i["resolved_path"] for i in imports if i["resolved_path"]]
        external_pkgs = sorted({i["raw_specifier"] for i in imports if i["is_external"]})
        base = posixpath.basename(file_path)

        if doc:
            summary_short = f"{base} ({role.replace('_', ' ')} in '{module_id}'): {doc}"
        else:
            exp_text = f" exporting {', '.join(exports[:4])}" if exports else ""
            summary_short = (
                f"{base} serves as a {role.replace('_', ' ')} in the '{module_id}' module"
                f"{exp_text}, connecting to {len(internal_deps)} internal file(s)."
            )

        parsed_records.append(
            {
                "file_path": file_path,
                "language": language,
                "lines_of_code": lines_of_code,
                "module_id": module_id,
                "subsystem_id": subsystem_id,
                "role": role,
                "is_entry_point": is_entry,
                "entry_point_reason": entry_reason,
                "imports": imports,
                "internal_dependencies": internal_deps,
                "external_packages": external_pkgs,
                "exports": exports,
                "symbols": symbols,
                "docstring": doc,
                "summary_short": summary_short,
            }
        )

    return parsed_records
