# Product Requirements Document (PRD)
## Tracekit — AI-Powered Codebase Intelligence Platform

---

## 1. Executive Summary & Product Vision

**Tracekit** (working platform name) is an AI-powered codebase intelligence platform designed as a rigorous developer-tools product rather than an AI chatbot bolted onto a code graph.

When an engineer joins a team or inherits a repository with hundreds of files, dozens of modules, multiple services, and sparse documentation, they typically spend days answering basic architectural questions:
- *What is this software, and what problem does it solve?*
- *Where does the application start?*
- *How is it architected, and how do its components work together?*
- *Which files and modules depend on which other files?*
- *What happens when a particular function, service, or module changes?*
- *What happens end-to-end when a user performs a specific action?*

**The Central Idea**: Give the platform a repository (via public GitHub URL or permitted local path). Get an explorable architectural dependency map, a **Whole-Codebase Understanding Engine** that explains the system as if a senior engineer were onboarding you, a source-grounded AI assistant with verifiable file/line citations, and a deterministic structural change-impact analyzer.

> **Positioning**: Tracekit does not replace an IDE, GitHub, or a developer. It is an intelligence layer that helps developers understand, navigate, and reason about unfamiliar and complex software with verifiable structural and semantic evidence.

---

## 2. Explicit Scope Boundaries & Honesty Policy

A core engineering principle of Tracekit is **strict honesty about static analysis vs. inferred AI conclusions**:
1. **Structural Dependency & Import Graph (Current Scope)**:
   - Our structural engine constructs file-level and module-level dependency graphs based on static AST extraction of imports, exports, entry points, and module boundaries.
   - **Risk & Impact Badges**: Structural impact scores and risk badges are based on deterministic graph reachability (direct and transitive dependents, centrality, coupling)—they are *structural heuristics*, not predictions that a change is guaranteed to cause a runtime bug.
2. **Non-Claimed Advanced Static Analysis (Future Extensions)**:
   - Function-level call graphs, inter-procedural data-flow analysis, control-flow graphs (CFGs), and semantic program slicing are explicitly documented as **Future Extensions** and are never claimed as active capabilities until implemented and benchmarked.
3. **Confirmed Relationships vs. Inferred Conclusions**:
   - Every AI response and architectural summary explicitly separates **Confirmed Structural Facts** (verified via AST/dependency graph and file citations) from **Inferred Architectural Explanations** (synthesized via hierarchical LLM summarization).

---

## 3. Target Personas & Primary User Journeys

### 3.1 Target Personas
- **Onboarding Software Engineer**: Needs a structured, senior-engineer-caliber walkthrough of an unfamiliar codebase within minutes.
- **Tech Lead / Staff Architect**: Needs to audit module boundaries, identify highly coupled bottlenecks, and evaluate blast radius before approving refactors.
- **Open-Source Contributor / Reviewer**: Needs to rapidly locate where a feature lives and what downstream modules depend on it.

### 3.2 End-to-End User Journey
1. **Connect a Repository**: Paste a public GitHub HTTPS URL or specify an allowed local repository path (or launch the precomputed **Demo Mode**).
2. **Analyze the Codebase**: The API Gateway validates and clones/reads the repository at a pinned commit (`repository_id + commit_sha`), filters files safely, and coordinates the Python AI & Parsing Service.
3. **Generate Multi-Layer Intelligence**:
   - Extract AST-based imports, exports, symbols, and entry points.
   - Build the directed dependency graph and compute centrality/impact metrics.
   - Chunk source code, generate local embeddings (`all-MiniLM-L6-v2`), and persist an isolated per-revision FAISS index.
   - Run the **Hierarchical Codebase Understanding Engine** (Level 1 File -> Level 2 Module -> Level 3 Subsystem -> Level 4 Whole-Repository Knowledge Base).
4. **Understand the Whole Codebase (`Understand Codebase` Page)**:
   - Read a structured 6-part onboarding guide: *01 Project Overview*, *02 Architecture Overview*, *03 How the Application Works*, *04 Module Breakdown*, *05 Developer Onboarding*, and *06 Technical Assessment*.
5. **Explore the Architecture (`Graph Explorer` Page)**:
   - Interact with the Cytoscape.js dependency graph: search nodes, filter by module type/language, inspect node details, and toggle **Focus Mode**.
6. **Analyze Change Impact (`Impact Mode`)**:
   - Select any file or module (e.g., `auth.service.ts` or `database.ts`) to traverse direct and transitive dependents, inspect the structural blast radius, and view risk heuristics.
7. **Ask the AI Assistant (`AI Panel` & Contextual Q&A)**:
   - Ask architectural or implementation questions (e.g., *"If I modify the authentication service, what should I inspect before merging?"*). Receive answers combining FAISS semantic retrieval + dependency graph neighborhood context + clickable file/line citations and live graph node highlighting.

---

## 4. Seven Core Functional Modules

### Module 1: Repository Ingestion & Isolation
- Public GitHub HTTPS repository input with strict URL allowlisting and shallow cloning (`--depth 1`).
- Local repository path ingestion with canonical path validation and sandbox boundary enforcement.
- Branch and `commit_sha` identification.
- Strict file filtering (ignoring `node_modules`, `.git`, lockfiles, binaries, oversized files, and sensitive `.env` secrets).
- Real-time analysis progress and status tracking.
- **Strict Revision Isolation**: Every artifact (graph, chunks, FAISS index, hierarchical summaries) is keyed by `analysis_id = f"{repo_id}_{commit_sha}"`. Zero cross-repository data leakage.

### Module 2: Structural Code Intelligence Engine
- Language and file-role detection (TypeScript, JavaScript, Python, JSON/Config, Markdown/Docs).
- AST-backed import, export, symbol (classes, functions, interfaces), and dependency extraction (using Tree-sitter / Python `ast` with regex fallback only where grammar is unavailable).
- Module boundary identification (grouping files by directory/domain cohesion) and entry-point discovery (`main.py`, `index.ts`, `server.ts`, `app.tsx`, package scripts).
- Relative and workspace alias import resolution into canonical repository-relative file IDs.

### Module 3: Interactive Architecture Graph
- Cytoscape.js graph canvas supporting pan, zoom, layout switching (`dagre` hierarchical, `cose` force-directed, `breadthfirst`), node selection, and edge direction inspection.
- **Focus Mode**: Isolate a selected node and its immediate 1-hop incoming/outgoing neighborhood.
- Real-time search by filename/symbol and filtering by language, directory module, or architectural role (Entry Point, Core Module, Utility, Config).
- Visual synchronization with the AI Assistant (clicking a citation or receiving an AI answer highlights relevant graph nodes).

### Module 4: Whole-Codebase Understanding Engine (Primary Differentiator)
A dedicated subsystem that constructs persistent, hierarchical knowledge of the entire repository rather than doing ad-hoc single-chunk RAG:
- **Level 1 — File Understanding**: Purpose, exported symbols, imports, dependents, and architectural role.
- **Level 2 — Module Understanding**: Synthesizes related files (e.g., `auth.controller.ts`, `auth.service.ts`, `auth.middleware.ts`) with their internal/external dependency edges.
- **Level 3 — Subsystem Understanding**: Combines modules into architectural subsystems (e.g., API Gateway, Authentication, Data Access, UI Layer).
- **Level 4 — Whole-System Understanding**: Generates the 6-section **Understand Codebase** artifact (*Project Overview, Architecture Overview, Execution Flows & User Journeys, Module Breakdown, Developer Onboarding, Technical Assessment*), grounded in verified file links.

### Module 5: Semantic Code Intelligence & Hybrid GraphRAG Assistant
- AST-aware code chunking preserving file paths, symbol names, and exact line ranges (`start_line`, `end_line`).
- Local vector embeddings (`sentence-transformers/all-MiniLM-L6-v2` with deterministic local fallback embedding mode for offline/CI resilience).
- Per-repository FAISS vector similarity search.
- **Hybrid Retrieval Pipeline**: Combines Top-K semantic chunks from FAISS with structural 1-hop/2-hop dependency context from the Graph Engine before prompting the LLM.
- **Provider-Independent `LLMProvider` Interface**: Native **Ollama Local Adapter** for zero-cost local reasoning, optional OpenAI-compatible adapter, and a **Deterministic Structural Synthesis Fallback** so the platform works out-of-the-box in Demo Mode or without external API keys.

### Module 6: Structural Change-Impact Analysis
- **Direct Dependency Inspection**: Immediate callers/importers (`in-degree`) and callees/imports (`out-degree`).
- **Transitive Dependency Traversal**: Reverse-BFS / reachability traversal along `IMPORTS` edges to find every upstream file and module potentially affected by a modification.
- **Structural Impact Scoring**: Normalized score (`0–100`) and severity tier (`LOW`, `MEDIUM`, `HIGH`, `CRITICAL`) derived from transitive dependent ratio, module boundary crossings, and entry-point proximity.
- Visual blast-radius overlay on the Cytoscape graph.

### Module 7: Repository Intelligence & Evaluation Dashboard
- Repository statistics: file counts, LOC, language breakdown, module breakdown, most depended-on core bottlenecks, entry points, and analysis history.
- **Engineering Evaluation Dashboard (`/benchmarks`)**: Live view of the 6 benchmark suites (Parser F1, Retrieval Recall@5/MRR/nDCG@5, AI Groundedness/Citation Precision, Impact Reachability Accuracy, Whole-Codebase Understanding Score, and Latency/Scalability metrics) loaded directly from stored benchmark evaluation runs.

---

## 5. Phase-Wise Development Roadmap & Acceptance Criteria

| Phase | Milestone | Key Deliverables | Measurable Acceptance Criteria |
| :--- | :--- | :--- | :--- |
| **Phase 0** | Foundation & Monorepo Shell | Turborepo + `pnpm` workspace, shared packages (`config`, `utils`, `parser`, `graph-engine`, `ui`), Next.js web shell, Express API scaffold, FastAPI service scaffold. | All workspace packages typecheck and build cleanly; all major routes (`/`, `/dashboard`, `/graph`, `/understand`, `/benchmarks`) render without errors. |
| **Phase 1** | Structural Code Intelligence | AST-based parser (Python `ast` + TS/JS Tree-sitter/lexical AST parser), import resolver, entry-point detector, graph builder. | On gold-standard test repositories, parser achieves **Precision >= 95%**, **Recall >= 90%**, **F1 >= 92%** against manually verified dependency edges. |
| **Phase 2** | Persistent Knowledge Store & Ingestion | Unified `POST /api/repo/analyze` for GitHub URLs and local paths, revision-scoped storage (`RepositoryKnowledge/<repo_id>_<commit_sha>/`), security guardrails. | Analyze multiple distinct repositories without cross-repo leakage; path traversal and oversized file regressions pass 100%. |
| **Phase 3** | Whole-Codebase Understanding Engine | 4-level hierarchical summarization pipeline (File -> Module -> Subsystem -> Whole System) + `Understand Codebase` 6-section UI page + execution flow tracer. | Generates complete 6-section architecture & onboarding dossier with 100% valid file citations on any ingested repository. |
| **Phase 4** | Semantic RAG & Hybrid AI Assistant | Code chunking with line numbers, FAISS per-repo indexing, hybrid Graph+Vector retrieval, `LLMProvider` with **Ollama** + deterministic fallback. | Retrieval achieves **Recall@5 >= 85%**, **MRR >= 0.75** on benchmark queries; answers separate confirmed facts from inferred conclusions and return clickable citations + graph node IDs. |
| **Phase 5** | Graph Superpowers & Impact Mode | Cytoscape interactive explorer, Focus Mode, search/filter by module & language, reverse-reachability Change-Impact Mode with blast-radius scoring. | Selecting any node in Impact Mode highlights exact direct (1-hop) and transitive (N-hop) dependents with 100% agreement with graph reachability ground truth. |
| **Phase 6** | Demo Mode & Operational Resilience | Preloaded multi-module reference repository with precomputed knowledge store, instant zero-config exploration, graceful offline/timeout fallbacks. | A brand-new user can explore Dashboard, Understand Codebase, Graph Explorer, Impact Mode, and AI Q&A immediately without configuring any API key or cloning a repo. |
| **Phase 7** | Verification & Evaluation Suite | Automated unit, integration, and security tests; executable benchmark runner computing all 6 benchmark categories and persisting JSON reports for the Evaluation Dashboard. | Full test suite passes; `/benchmarks` page loads real measured metrics from persisted evaluation runs. |
