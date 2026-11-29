# Tracekit — AI-Powered Codebase Intelligence & Whole-Codebase Understanding Platform

**Understand software. Explore architecture. Reason about structural change impact.**

Tracekit is a developer-tools platform that ingests a software repository (via public GitHub URL or permitted local path) and builds a revision-isolated **Repository Knowledge Base** (`repository_id + commit_sha`), combining:
1. **Whole-Codebase Understanding Engine (4-Level Hierarchical Synthesis)**: Bottom-up synthesis from Level-1 File ASTs $\to$ Level-2 Module Clusters $\to$ Level-3 Architectural Subsystems $\to$ Level-4 6-part Senior Engineer Onboarding & Technical Assessment dossier.
2. **Interactive Cytoscape Architecture Graph & Change-Impact Explorer**: Search, module/language filtering, 1-hop **Focus Mode**, and reverse-BFS **Change-Impact Mode** computing direct (1-hop) and transitive (N-hop) blast radius with structural coupling heuristics.
3. **Hybrid GraphRAG Conversational AI Assistant**: Combines per-revision vector chunk similarity with dependency graph neighborhood context, explicitly separates **Confirmed Structural Facts** from **Inferred Conclusions**, provides clickable `file#Lstart-Lend` citations, and refuses to hallucinate on unanswerable queries.
4. **Quantitative Engineering Benchmark Suite & Dashboard**: Evaluates 6 benchmark suites (Parser F1, Semantic Retrieval Recall@5/MRR/nDCG@5, AI Citation Groundedness, Change-Impact Reachability, Whole-Codebase Understanding, and Performance/Scalability) and loads live measured reports in `/benchmarks`.

---

## Monorepo Architecture

```text
tracekit/
├── apps/
│   ├── web/                  # Next.js 15 frontend (Understand, Graph, Dashboard, Benchmarks)
│   └── api/                  # Express API Gateway (Zod validation, simple-git shallow cloning)
├── services/
│   └── ai_service/           # Python FastAPI intelligence service
│       ├── parser/           # Python ast + TS/JS AST import/symbol extractor
│       ├── graph/            # Directed dependency graph, execution flows, & change-impact
│       ├── understanding/    # 4-level Hierarchical Whole-Codebase Understanding Engine
│       ├── embeddings/       # Symbol-aware code chunker & revision vector index
│       ├── retrieval/        # Hybrid GraphRAG engine with fact/inference separation
│       ├── llm/              # Provider-independent LLMProvider (Ollama local + fallback)
│       └── benchmarks/       # 6-suite quantitative benchmark runner
├── packages/
│   ├── config/               # @tracekit/config — shared limits & language configs
│   ├── utils/                # @tracekit/utils — URL allowlisting, path safety, secret redaction
│   ├── parser/               # @tracekit/parser — shared AST parser & import resolver
│   ├── graph-engine/         # @tracekit/graph-engine — graph builder & impact reachability
│   └── ui/                   # @tracekit/ui — shared risk & role theme tokens
└── docs/
    ├── PRD.md                # Product Requirements Document
    ├── SRS.md                # Software Requirements Specification
    ├── ARCHITECTURE.md       # System Architecture & Pipeline Specification
    └── BENCHMARKS.md         # Engineering Validation & Benchmarking Specification
```

---

## Quick Start

### 1. Install Dependencies & Build
```bash
pnpm install
pnpm build
```

### 2. Run the Platform
```bash
pnpm --filter @tracekit/web dev
```
Open `http://localhost:3000`:
- **Preloaded Demo Mode** (`nexus-commerce-core`) is available immediately with zero API keys or setup.
- To analyze a **local repository** (including Tracekit itself with `.`), use the top ingestion bar.
- To enable local **Ollama** LLM generation alongside the structural engine, set `TRACEKIT_ENABLE_OLLAMA=1` (and optionally `OLLAMA_MODEL=qwen2.5-coder:7b`).

### 3. Run Verification & Benchmark Suites
```bash
# TypeScript unit & Express API Gateway integration tests
pnpm test

# Python AST parser, cross-repository isolation, and benchmark tests
pnpm ai:test

# Re-run all 6 quantitative benchmark suites and persist report to storage/benchmarks/latest_report.json
pnpm benchmarks:run
```
