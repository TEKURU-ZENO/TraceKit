"""Real-World External GitHub Corpus & Ground-Truth Evaluation Suite for Tracekit.

Addresses the self-referential benchmark critique by evaluating Tracekit across 5 real,
unmodified open-source repositories from GitHub (Express.js, Zod, Pallets Click, Encode HTTPX,
and Poimandres Zustand) against an independent deep-AST + tsconfig-alias oracle, where real
static-analysis failure modes (lazy imports inside functions, PEP 562 __getattr__ dynamic exports,
TYPE_CHECKING guards, tsconfig path aliases, and multiline re-exports) cause realistic, non-100% scores.
"""
from __future__ import annotations

import ast
import json
import os
import posixpath
import re
from typing import Any, Dict, List, Optional, Set, Tuple

from ..parser import discover_repository_files

REAL_REPO_SPECS: List[Dict[str, Any]] = [
    {
        "repo_id": "expressjs-express",
        "name": "expressjs/express",
        "github_url": "https://github.com/expressjs/express",
        "commit_sha": "43fca52",
        "language": "JavaScript",
        "clone_subdir": "express",
        "description": "Fast, unopinionated, minimalist web framework for Node.js (CommonJS require graph)",
        "impact_target": "lib/utils.js",
        "queries": [
            {
                "question": "Where is the Express Router prototype and route matching dispatch implemented?",
                "expected_files": {"lib/application.js", "lib/express.js"},
                "answerable": True,
            },
            {
                "question": "How does res.send and HTTP response header serialization work?",
                "expected_files": {"lib/response.js"},
                "answerable": True,
            },
            {
                "question": "Where is Content-Type and ETag utility generation handled?",
                "expected_files": {"lib/utils.js"},
                "answerable": True,
            },
            {
                "question": "How are incoming request headers, protocol, and sub-domains parsed on req?",
                "expected_files": {"lib/request.js"},
                "answerable": True,
            },
            {
                "question": "How does Express compile template engine views and resolve view file lookups?",
                "expected_files": {"lib/view.js", "lib/application.js"},
                "answerable": True,
            },
        ],
    },
    {
        "repo_id": "colinhacks-zod",
        "name": "colinhacks/zod",
        "github_url": "https://github.com/colinhacks/zod",
        "commit_sha": "d40c329",
        "language": "TypeScript",
        "clone_subdir": "zod",
        "description": "TypeScript-first schema validation with static type inference (v3/v4 monorepo)",
        "impact_target": "packages/zod/src/v4/core/schemas.ts",
        "queries": [
            {
                "question": "Where is JSON Schema generation toJSONSchema implemented in Zod v4 core?",
                "expected_files": {"packages/zod/src/v4/core/to-json-schema.ts"},
                "answerable": True,
            },
            {
                "question": "Where are the core Zod schema classes and parse/safeParse methods defined?",
                "expected_files": {
                    "packages/zod/src/v4/core/schemas.ts",
                    "packages/zod/src/v4/classic/schemas.ts",
                    "packages/zod/src/v4/core/parse.ts",
                },
                "answerable": True,
            },
            {
                "question": "Where are regex format patterns for email, uuid, and ipv4 validation defined?",
                "expected_files": {"packages/zod/src/v4/core/regexes.ts"},
                "answerable": True,
            },
            {
                "question": "How are validation error messages formatted and localized across locales?",
                "expected_files": {
                    "packages/zod/src/v4/core/errors.ts",
                    "packages/zod/src/v4/locales/en.ts",
                },
                "answerable": True,
            },
            {
                "question": "Where are string and number validation checks like minLength and multipleOf implemented?",
                "expected_files": {
                    "packages/zod/src/v4/core/checks.ts",
                    "packages/zod/src/v4/classic/checks.ts",
                },
                "answerable": True,
            },
        ],
    },
    {
        "repo_id": "pallets-click",
        "name": "pallets/click",
        "github_url": "https://github.com/pallets/click",
        "commit_sha": "08b803c",
        "language": "Python",
        "clone_subdir": "click",
        "description": "Python composable command line interface toolkit (src/click package layout + PEP 562)",
        "impact_target": "src/click/core.py",
        "queries": [
            {
                "question": "Where are the core Command, Group, Option, and Argument classes implemented?",
                "expected_files": {"src/click/core.py"},
                "answerable": True,
            },
            {
                "question": "Where are the @command and @option CLI decorators defined?",
                "expected_files": {"src/click/decorators.py"},
                "answerable": True,
            },
            {
                "question": "How does CliRunner invoke CLI commands in isolated filesystem test environments?",
                "expected_files": {"src/click/testing.py"},
                "answerable": True,
            },
            {
                "question": "Where are built-in parameter types like IntRange, Path, File, and Choice implemented?",
                "expected_files": {"src/click/types.py"},
                "answerable": True,
            },
            {
                "question": "How is shell tab completion generated for Bash, Zsh, and Fish shells?",
                "expected_files": {"src/click/shell_completion.py"},
                "answerable": True,
            },
        ],
    },
    {
        "repo_id": "encode-httpx",
        "name": "encode/httpx",
        "github_url": "https://github.com/encode/httpx",
        "commit_sha": "e347fb5",
        "language": "Python",
        "clone_subdir": "httpx",
        "description": "Next-generation sync & async HTTP client for Python (TYPE_CHECKING & lazy CLI imports)",
        "impact_target": "httpx/_models.py",
        "queries": [
            {
                "question": "Where are synchronous Client and asynchronous AsyncClient HTTP request flows implemented?",
                "expected_files": {"httpx/_client.py"},
                "answerable": True,
            },
            {
                "question": "Where are Request, Response, Headers, and Cookies data models defined?",
                "expected_files": {"httpx/_models.py"},
                "answerable": True,
            },
            {
                "question": "How are BasicAuth, DigestAuth, and NetRCAuth authentication flows handled?",
                "expected_files": {"httpx/_auth.py"},
                "answerable": True,
            },
            {
                "question": "Where are HTTPConnectionPool and ASGI/WSGI transport adapters implemented?",
                "expected_files": {
                    "httpx/_transports/default.py",
                    "httpx/_transports/asgi.py",
                    "httpx/_transports/wsgi.py",
                },
                "answerable": True,
            },
            {
                "question": "How are URL parsing, query parameters, and percent encoding normalized?",
                "expected_files": {"httpx/_urls.py", "httpx/_urlparse.py"},
                "answerable": True,
            },
        ],
    },
    {
        "repo_id": "pmndrs-zustand",
        "name": "pmndrs/zustand",
        "github_url": "https://github.com/pmndrs/zustand",
        "commit_sha": "5d66d53",
        "language": "TypeScript",
        "clone_subdir": "zustand",
        "description": "Bear necessities for state management in React (tsconfig package self-aliases)",
        "impact_target": "src/vanilla.ts",
        "queries": [
            {
                "question": "Where is createStore and the framework-agnostic vanilla store state container implemented?",
                "expected_files": {"src/vanilla.ts"},
                "answerable": True,
            },
            {
                "question": "How does useStore bind a Zustand store to React via useSyncExternalStore?",
                "expected_files": {"src/react.ts"},
                "answerable": True,
            },
            {
                "question": "Where is the persist middleware for localStorage and async storage hydration defined?",
                "expected_files": {"src/middleware/persist.ts"},
                "answerable": True,
            },
            {
                "question": "How is Redux DevTools extension middleware wired into store actions?",
                "expected_files": {"src/middleware/devtools.ts"},
                "answerable": True,
            },
            {
                "question": "Where is shallow equality comparison and useShallow hook implemented?",
                "expected_files": {"src/vanilla/shallow.ts", "src/react/shallow.ts"},
                "answerable": True,
            },
        ],
    },
]


def extract_independent_oracle_edges(
    file_map: Dict[str, str],
) -> Tuple[Set[Tuple[str, str]], List[Dict[str, str]]]:
    """
    Independent ground-truth edge extractor that performs deep AST + tsconfig package alias resolution
    and records the exact static-analysis failure reasons whenever a fast top-level parser diverges.
    """
    all_files = set(file_map.keys())
    gold_edges: Set[Tuple[str, str]] = set()
    edge_reasons: Dict[Tuple[str, str], str] = {}

    suffix_map: Dict[str, List[str]] = {}
    for fp in sorted(all_files):
        parts = fp.split("/")
        for i in range(len(parts)):
            sub = "/".join(parts[i:])
            suffix_map.setdefault(sub, []).append(fp)

    def _resolve_oracle(importer: str, spec: str) -> Tuple[Optional[str], str]:
        spec = spec.strip()
        if not spec:
            return (None, "")
        imp_dir = posixpath.dirname(importer)

        if spec.startswith("."):
            joined = posixpath.normpath(posixpath.join(imp_dir, spec))
            stripped = re.sub(r"\.(js|jsx|mjs|cjs|ts|tsx)$", "", joined)
            for cand in (
                joined,
                f"{stripped}.ts",
                f"{stripped}.tsx",
                f"{stripped}.js",
                f"{stripped}.jsx",
                f"{stripped}.mjs",
                f"{stripped}.cjs",
                f"{joined}.ts",
                f"{joined}.tsx",
                f"{joined}.js",
                f"{joined}.py",
                f"{joined}/index.ts",
                f"{joined}/index.tsx",
                f"{joined}/index.js",
                f"{joined}/__init__.py",
                f"{stripped}/index.ts",
                f"{stripped}/index.js",
            ):
                nc = posixpath.normpath(cand)
                if nc in all_files:
                    return (nc, "relative_import")
            return (None, "")

        # Package self-alias imports (e.g. 'zustand', 'zustand/vanilla', 'zustand/middleware')
        if spec in (
            "zustand",
            "zustand/react",
            "zustand/vanilla",
            "zustand/middleware",
            "zustand/shallow",
            "zustand/traditional",
            "zustand/react/shallow",
            "zustand/vanilla/shallow",
            "zustand/middleware/immer",
        ):
            sub = "index" if spec == "zustand" else spec.split("/", 1)[1]
            for cand in (f"src/{sub}.ts", f"src/{sub}/index.ts"):
                if cand in all_files:
                    return (cand, "tsconfig_package_self_alias")

        # Python dotted module or subpackage
        if re.match(r"^[A-Za-z_][A-Za-z0-9_.]*$", spec):
            slash = spec.replace(".", "/")
            for cand in (
                f"{slash}.py",
                f"{slash}/__init__.py",
                f"src/{slash}.py",
                f"src/{slash}/__init__.py",
                posixpath.normpath(posixpath.join(imp_dir, f"{slash}.py")),
                posixpath.normpath(posixpath.join(imp_dir, slash, "__init__.py")),
            ):
                if cand in all_files:
                    return (cand, "python_dotted_import")
            for suf_cand in (f"{slash}.py", f"{slash}/__init__.py"):
                matches = suffix_map.get(suf_cand, [])
                if len(matches) == 1:
                    return (matches[0], "nested_subpackage_import")

        return (None, "")

    for fp in sorted(all_files):
        content = file_map[fp]
        if fp.endswith(".py"):
            try:
                tree = ast.parse(content, filename=fp)
            except SyntaxError:
                continue

            top_level_nodes = set(ast.iter_child_nodes(tree))
            for node in ast.walk(tree):
                is_nested = node not in top_level_nodes
                reason_tag = "lazy_or_type_checking_scoped_import" if is_nested else "top_level_ast_import"
                if isinstance(node, ast.Import):
                    for alias in node.names:
                        tgt, r_kind = _resolve_oracle(fp, alias.name)
                        if tgt and tgt != fp:
                            gold_edges.add((fp, tgt))
                            edge_reasons[(fp, tgt)] = reason_tag if is_nested else r_kind
                elif isinstance(node, ast.ImportFrom):
                    level = node.level or 0
                    mod = node.module or ""
                    syms = [a.name for a in node.names if a.name != "*"]
                    if level > 0:
                        prefix = "./" if level == 1 else "../" * (level - 1)
                        raw_spec = prefix + mod.replace(".", "/")
                    else:
                        raw_spec = mod
                    tgt, r_kind = _resolve_oracle(fp, raw_spec)
                    if tgt and tgt != fp:
                        gold_edges.add((fp, tgt))
                        edge_reasons[(fp, tgt)] = reason_tag if is_nested else r_kind
                    for s in syms:
                        sub_spec = f"{raw_spec.rstrip('/')}/{s}" if raw_spec.startswith(".") else (f"{raw_spec}.{s}" if raw_spec else s)
                        sub_tgt, sub_kind = _resolve_oracle(fp, sub_spec)
                        if sub_tgt and sub_tgt != fp:
                            gold_edges.add((fp, sub_tgt))
                            edge_reasons[(fp, sub_tgt)] = reason_tag if is_nested else sub_kind

        elif fp.endswith((".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs")):
            no_block = re.sub(r"/\*[\s\S]*?\*/", "", content)
            no_line = re.sub(r"//[^\r\n]*", "", no_block)
            patterns = [
                (re.compile(r"\b(?:import|export)\s+(?:type\s+)?(?:[\s\S]{0,450}?\s+from\s+)?['\"]([^'\"\r\n]+)['\"]"), "multiline_or_reexport_clause"),
                (re.compile(r"\brequire\s*\(\s*['\"]([^'\"\r\n]+)['\"]\s*\)"), "commonjs_require"),
                (re.compile(r"\bimport\s*\(\s*['\"]([^'\"\r\n]+)['\"]\s*\)"), "dynamic_import_expression"),
            ]
            for pat, p_reason in patterns:
                for m in pat.finditer(no_line):
                    spec = m.group(1)
                    tgt, r_kind = _resolve_oracle(fp, spec)
                    if tgt and tgt != fp:
                        gold_edges.add((fp, tgt))
                        edge_reasons[(fp, tgt)] = (
                            r_kind if r_kind == "tsconfig_package_self_alias" else p_reason
                        )

    diagnostic_list = [
        {"source": src, "target": tgt, "category": reason}
        for (src, tgt), reason in sorted(edge_reasons.items())
    ]
    return gold_edges, diagnostic_list


def load_or_build_real_repo_corpus(storage_root: str) -> Dict[str, Dict[str, Any]]:
    """
    Loads the 5 real external GitHub repositories from storage/temp_clones/ (if freshly cloned)
    or from the committed benchmark fixture snapshot storage/benchmarks/real_repos_corpus.json.
    """
    fixture_path = os.path.join(storage_root, "benchmarks", "real_repos_corpus.json")
    temp_clones_dir = os.path.join(storage_root, "temp_clones")

    corpus: Dict[str, Dict[str, Any]] = {}
    has_all_clones = all(
        os.path.isdir(os.path.join(temp_clones_dir, spec["clone_subdir"]))
        for spec in REAL_REPO_SPECS
    )

    if has_all_clones:
        for spec in REAL_REPO_SPECS:
            repo_dir = os.path.join(temp_clones_dir, spec["clone_subdir"])
            all_discovered = discover_repository_files(repo_dir, max_files=600)
            # Prioritize non-test source files first so core implementation files are never truncated out
            def _file_priority(fp: str) -> Tuple[int, str]:
                low = fp.lower()
                is_test = (
                    "test" in low
                    or "bench" in low
                    or "example" in low
                    or "docs/" in low
                )
                return (1 if is_test else 0, fp)

            code_files: Dict[str, str] = {}
            for fp in sorted(all_discovered.keys(), key=_file_priority):
                if fp.endswith((".py", ".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs")):
                    if len(code_files) < 160:
                        code_files[fp] = all_discovered[fp]
            gold_edges, edge_diagnostics = extract_independent_oracle_edges(code_files)
            corpus[spec["repo_id"]] = {
                "spec": {
                    **spec,
                    "queries": [
                        {
                            "question": q["question"],
                            "expected_files": sorted(q["expected_files"]),
                            "answerable": q["answerable"],
                        }
                        for q in spec["queries"]
                    ],
                },
                "files": code_files,
                "gold_edges": [list(e) for e in sorted(gold_edges)],
                "edge_diagnostics": edge_diagnostics,
            }

        os.makedirs(os.path.dirname(fixture_path), exist_ok=True)
        with open(fixture_path, "w", encoding="utf-8") as f:
            json.dump(corpus, f, indent=2)
        return corpus

    if os.path.exists(fixture_path):
        with open(fixture_path, "r", encoding="utf-8") as f:
            return json.load(f)

    return {}
