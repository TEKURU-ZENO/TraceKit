# Software Requirements Specification (SRS)
## Tracekit — AI-Powered Codebase Intelligence Platform

---

## 1. System Boundaries & Architectural Rules

1. **Strict Layer Separation**:
   - `apps/web` (Next.js Frontend) communicates **only** with `apps/api` (Express API Gateway) over typed REST endpoints (or proxied `/api/*` routes). It must never access FAISS indexes, filesystem repositories, or the Python parser directly.
   - `apps/api` (Express API Gateway) owns request validation (Zod), URL/path security allowlisting, Git shallow cloning (`simple-git`), rate/resource guarding, and orchestration calls to `services/ai-service`.
   - `services/ai-service` (Python FastAPI) owns AST parsing, dependency graph construction, hierarchical codebase summarization, code chunking, vector embeddings, FAISS indexing, hybrid retrieval, and `LLMProvider` execution.
   - `packages/*` (`parser`, `graph-engine`, `utils`, `ui`, `config`) contain shared TypeScript schemas, pure graph algorithms (reachability, impact scoring, centrality), and UI components.
2. **Repository Revision Isolation**:
   - Every analysis is uniquely identified by `analysis_id = f"{repo_id}_{commit_sha}"` (where `repo_id` is a deterministic slug + hash of the normalized repository URL or canonical path).
   - All storage lives under `storage/RepositoryKnowledge/<analysis_id>/`. No global mutable FAISS index is shared across repositories.

---

## 2. Shared Data Schemas & Storage Layout

### 2.1 Persistent `RepositoryKnowledge` Directory Structure

Every analyzed repository revision produces the following self-contained artifact directory:

```text
storage/RepositoryKnowledge/<analysis_id>/
├── repository_metadata.json      # Repo identity, commit_sha, stats, languages, status
├── dependency_graph.json         # Nodes, directed edges, module clusters, metrics
├── entry_points.json             # Detected entry points with confidence & reasons
├── execution_flows.json          # Traced execution paths from entry points through dependencies
├── architecture_summary.json     # Structured 6-section Whole-Codebase Understanding payload
├── project_overview.md           # Rendered Markdown onboarding & architecture document
├── file_summaries/               # Level 1 per-file structured intelligence JSONs
│   └── <file_hash>.json
├── module_summaries/             # Level 2 per-module aggregated intelligence JSONs
│   └── <module_id>.json
├── subsystem_summaries/          # Level 3 per-subsystem intelligence JSONs
│   └── <subsystem_id>.json
├── embeddings/
│   └── chunks_metadata.json      # Code chunks with file_path, start_line, end_line, symbol
└── faiss_index/
    └── index.faiss               # Per-revision vector index (or numpy/FAISS binary store)
```

### 2.2 Core JSON Contracts

#### A. `RepositoryMetadata` (`repository_metadata.json`)
```json
{
  "analysis_id": "tracekit-demo_a1b2c3d",
  "repo_id": "tracekit-demo",
  "name": "order-platform-core",
  "source_type": "demo | github | local",
  "source_url_or_path": "https://github.com/example/order-platform-core",
  "branch": "main",
  "commit_sha": "a1b2c3d4e5f6",
  "analyzed_at": "2026-11-29T12:00:00Z",
  "status": "completed",
  "stats": {
    "total_files": 24,
    "total_lines": 3420,
    "total_modules": 6,
    "total_subsystems": 4,
    "total_edges": 48,
    "total_chunks": 86,
    "languages": {
      "TypeScript": { "files": 18, "lines": 2650, "percentage": 77.5 },
      "Python": { "files": 4, "lines": 590, "percentage": 17.2 },
      "JSON": { "files": 2, "lines": 180, "percentage": 5.3 }
    },
    "parse_coverage_pct": 100.0,
    "duration_ms": 1420
  }
}
```

#### B. `DependencyGraph` (`dependency_graph.json`)
```json
{
  "analysis_id": "tracekit-demo_a1b2c3d",
  "nodes": [
    {
      "id": "src/auth/auth.service.ts",
      "label": "auth.service.ts",
      "file_path": "src/auth/auth.service.ts",
      "language": "TypeScript",
      "module_id": "auth",
      "subsystem_id": "security-auth",
      "role": "service",
      "is_entry_point": false,
      "lines_of_code": 145,
      "exports": ["AuthService", "verifyToken", "issueSessionToken"],
      "imports_raw": ["../database/database.ts", "../user/user.service.ts", "./jwt.utils.ts"],
      "in_degree": 4,
      "out_degree": 3,
      "centrality_score": 0.68,
      "risk_level": "HIGH",
      "summary_short": "Core authentication service handling credential verification, JWT session issuance, and role validation."
    }
  ],
  "edges": [
    {
      "id": "src/auth/auth.service.ts->src/database/database.ts",
      "source": "src/auth/auth.service.ts",
      "target": "src/database/database.ts",
      "type": "IMPORTS",
      "symbols": ["dbPool", "queryWithRetry"],
      "is_resolved": true
    }
  ],
  "modules": [
    {
      "module_id": "auth",
      "name": "Authentication & Session Module",
      "subsystem_id": "security-auth",
      "path_prefix": "src/auth",
      "file_count": 5,
      "depends_on_modules": ["user", "database", "config"],
      "depended_on_by_modules": ["api", "orders", "admin"]
    }
  ]
}
```
> **Edge Direction Convention**: `source -> target` means **`source` depends on / imports `target`**.
> Therefore:
> - **Dependencies of `X`** (what `X` needs to work) = outgoing edges (`X -> Y`).
> - **Dependents of `X`** (what is impacted if `X` changes) = incoming edges (`Z -> X`), traversed backwards in Change-Impact Analysis.

#### C. `ArchitectureSummary` (`architecture_summary.json` — Whole-Codebase Understanding)
```json
{
  "analysis_id": "tracekit-demo_a1b2c3d",
  "generated_by": "ollama/qwen2.5-coder | structural-synthesis-engine",
  "sections": {
    "project_overview": {
      "title": "01 — Project Overview",
      "what_it_does": "...",
      "problem_it_solves": "...",
      "intended_users": ["..."],
      "main_features": ["..."],
      "citations": ["src/main.ts", "README.md"]
    },
    "architecture_overview": {
      "title": "02 — Architecture Overview",
      "architectural_pattern": "Layered Service-Oriented API + Worker Pipeline",
      "frontend_backend_split": "...",
      "services_and_modules": ["..."],
      "database_and_integrations": ["..."],
      "tech_stack": ["TypeScript", "Express", "PostgreSQL", "Redis"],
      "citations": ["src/main.ts", "src/database/database.ts"]
    },
    "how_it_works": {
      "title": "03 — How the Application Works",
      "application_startup": "...",
      "user_journeys": [
        {
          "name": "Authenticated Order Placement Flow",
          "steps": [
            "1. Request enters via src/api/routes.ts",
            "2. Auth guard verifies JWT in src/auth/auth.middleware.ts using src/auth/auth.service.ts",
            "3. Order controller validates payload and invokes src/orders/order.service.ts",
            "4. Payment charge processed via src/payments/payment.gateway.ts and persisted in src/database/database.ts"
          ],
          "involved_files": ["src/api/routes.ts", "src/auth/auth.middleware.ts", "src/auth/auth.service.ts", "src/orders/order.service.ts", "src/database/database.ts"]
        }
      ],
      "request_lifecycle": "...",
      "data_flow": "..."
    },
    "module_breakdown": [
      {
        "module_id": "auth",
        "name": "Authentication Module",
        "responsibility": "...",
        "important_files": ["src/auth/auth.service.ts", "src/auth/auth.middleware.ts"],
        "depends_on": ["database", "user", "config"],
        "depended_on_by": ["api", "orders"],
        "internal_relationships": "..."
      }
    ],
    "developer_onboarding": {
      "title": "05 — Developer Onboarding",
      "install_and_run": ["pnpm install", "pnpm dev"],
      "environment_variables": ["DATABASE_URL", "JWT_SECRET", "PORT"],
      "important_commands": ["pnpm test", "pnpm build"],
      "where_to_start": [
        { "task": "Add or modify an API endpoint", "start_at": "src/api/routes.ts" },
        { "task": "Modify authentication or session rules", "start_at": "src/auth/auth.service.ts" }
      ]
    },
    "technical_assessment": {
      "title": "06 — Technical Assessment",
      "architectural_observations": ["..."],
      "high_coupling_hotspots": [
        { "file_path": "src/database/database.ts", "reason": "Depended on directly or transitively by 83% of repository files." }
      ],
      "complex_modules": ["..."],
      "missing_documentation": ["..."],
      "investigation_areas": ["..."]
    }
  }
}
```

---

## 3. REST API Contracts

### 3.1 Express API Gateway (`apps/api`, default port `4000`)

| Method | Endpoint | Purpose | Request Body / Query | Response Payload |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Health check of Gateway & Python AI Service | None | `{ status: "ok", ai_service: "connected", llm_provider: "ollama" }` |
| `GET` | `/api/repo/list` | List all analyzed repository revisions + preloaded demo | None | `{ repositories: RepositoryMetadata[], active_demo_id: string }` |
| `POST` | `/api/repo/analyze` | Ingest and analyze a GitHub URL, local path, or demo reset | `{ source_type: "github" \| "local" \| "demo", url?: string, local_path?: string, branch?: string }` | `{ analysis_id, metadata: RepositoryMetadata }` |
| `GET` | `/api/repo/:analysisId/overview` | Fetch repository dashboard metadata, entry points, and stats | None | `{ metadata, entry_points, top_central_nodes, modules }` |
| `GET` | `/api/repo/:analysisId/graph` | Fetch full dependency graph with optional filters | `?module=&language=&search=&role=` | `DependencyGraph` |
| `GET` | `/api/repo/:analysisId/understand` | Fetch the 6-part Whole-Codebase Understanding dossier & hierarchical summaries | None | `{ architecture_summary, module_summaries, subsystem_summaries, execution_flows, project_overview_md }` |
| `GET` | `/api/repo/:analysisId/file` | Fetch single Level-1 file intelligence summary and safe source preview | `?path=src/auth/auth.service.ts` | `{ file_summary, source_preview, imports, dependents }` |
| `POST` | `/api/repo/:analysisId/impact` | Run direct and transitive Change-Impact Analysis on a target node/module | `{ target_id: "src/database/database.ts", max_depth?: number }` | `{ target, direct_dependents, transitive_dependents, affected_modules, impact_score, risk_level, affected_edges, explanation }` |
| `POST` | `/api/repo/:analysisId/chat` | Ask the Hybrid GraphRAG + Whole-Codebase Assistant a question | `{ question: string, focused_node_id?: string, mode?: "qa" \| "onboarding" \| "impact" }` | `{ answer, confirmed_facts: string[], inferred_conclusions: string[], citations: Citation[], highlight_node_ids: string[], retrieval_latency_ms: number, generation_latency_ms: number }` |
| `GET` | `/api/benchmarks/latest` | Load persisted benchmark evaluation results | None | `BenchmarkSuiteReport` |
| `POST` | `/api/benchmarks/run` | Trigger live benchmark evaluation across gold-standard datasets | `{ suites?: string[] }` | `BenchmarkSuiteReport` |

---

## 4. Functional Requirements (FR)

- **FR-01 (GitHub URL Validation)**: `POST /api/repo/analyze` with `source_type: "github"` MUST only accept `https://github.com/<owner>/<repo>` URLs matching `/^https:\/\/github\.com\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+(\.git)?\/?$/`. SSH, `file://`, private IPs, and non-GitHub hosts MUST be rejected with HTTP 400.
- **FR-02 (Path Traversal Prevention)**: Local repository analysis and file preview endpoints MUST resolve canonical paths via `path.resolve` / `os.path.realpath`, reject symlinks escaping the repository root, and enforce safe directory boundaries.
- **FR-03 (Resource & File Limits)**: Analysis MUST skip directories in `{.git, node_modules, .next, dist, build, __pycache__, .venv, venv, coverage}`, skip binary extensions, cap single file size at `512 KB`, and cap repository file count at `2,500` source files per analysis run.
- **FR-04 (Secret Redaction)**: Files matching `.env*`, `*.pem`, `*.key`, `*credentials*`, or inline high-entropy secret patterns (`sk-...`, `ghp_...`, `AKIA...`) MUST be excluded or redacted before chunking, indexing, or LLM prompting.
- **FR-05 (Provider-Independent LLM Interface)**: `services/ai-service/llm/provider.py` MUST implement `LLMProvider` with:
  1. `OllamaLLMProvider` (default local model via `OLLAMA_BASE_URL`, e.g., `http://localhost:11434`, auto-detecting available local models such as `qwen2.5-coder`, `llama3`, `mistral`, etc.).
  2. `OpenAICompatibleProvider` (when `OPENAI_API_KEY` is provided).
  3. `StructuralSynthesisProvider` (deterministic template + AST/graph synthesis fallback when Ollama/OpenAI is unreachable, guaranteeing 100% availability for Demo Mode, CI tests, and offline users).
- **FR-06 (Citation Grounding & Fact Separation)**: Every `/chat` response MUST return structured `citations` (`{ file_path, start_line, end_line, symbol, snippet, relevance_score }`), explicit `confirmed_facts` (derived directly from AST edges and retrieved code), `inferred_conclusions`, and `highlight_node_ids` for Cytoscape graph synchronization.
- **FR-07 (Unanswerable Question Honesty)**: When a user asks a question about functionality or files that do not exist in the repository (e.g., *"How are Kubernetes Helm charts deployed?"* on a repo without Kubernetes configs), the assistant MUST explicitly report that the repository contains insufficient evidence rather than hallucinating an answer.
