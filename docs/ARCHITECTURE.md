# System Architecture Specification
## Tracekit — AI-Powered Codebase Intelligence Platform

---

## 1. High-Level System Architecture

Tracekit is architected as a modular Turborepo monorepo separating interactive visualization (`apps/web`), request security and Git ingestion (`apps/api`), shared deterministic graph and parser contracts (`packages/*`), and deep code analysis / hierarchical AI reasoning (`services/ai-service`).

```mermaid
flowchart TB
    subgraph Client["Next.js Web Application (apps/web)"]
        UI_Dash["Repository Dashboard"]
        UI_Understand["Understand Codebase (6-Part Onboarding)"]
        UI_Graph["Cytoscape Graph Explorer & Impact Mode"]
        UI_Chat["Hybrid GraphRAG AI Assistant"]
        UI_Bench["Evaluation & Benchmark Dashboard"]
    end

    subgraph Gateway["Express API Gateway (apps/api)"]
        Val["Zod Validation & Security Guardrails"]
        Git["Git Ingestion (simple-git) & Path Sandbox"]
        Router["REST Controllers (/api/repo, /api/benchmarks)"]
    end

    subgraph Packages["Shared Workspace Packages (packages/*)"]
        PkgParser["@tracekit/parser (AST Types & Lexical Resolvers)"]
        PkgGraph["@tracekit/graph-engine (Reachability, Impact, Centrality)"]
        PkgUtils["@tracekit/utils (Redaction, Slug, Formatting)"]
        PkgUI["@tracekit/ui (Shared Design System Primitives)"]
    end

    subgraph AIService["Python FastAPI Intelligence Engine (services/ai-service)"]
        AST["AST & Tree-sitter Parser Engine"]
        GraphBuilder["Dependency Graph & Entry-Point Builder"]
        CUE["Codebase Understanding Engine (Levels 1-4)"]
        Embed["Chunker + Sentence-Transformers + FAISS"]
        HybridRAG["Hybrid Graph + Vector Retrieval Engine"]
        LLMAdapter["LLMProvider (Ollama Local / OpenAI / Structural Synthesis)"]
    end

    subgraph Storage["Isolated Repository Knowledge Store"]
        StoreDir["RepositoryKnowledge/<repo_id>_<commit_sha>/"]
        GraphJSON["dependency_graph.json & entry_points.json"]
        HierJSON["file / module / subsystem / architecture_summary.json"]
        FAISSIdx["faiss_index/ & chunks_metadata.json"]
    end

    Client <-->|"Typed REST JSON"| Gateway
    Gateway -->|"Internal HTTP"| AIService
    Gateway -.-> Packages
    Client -.-> Packages
    AST --> GraphBuilder
    GraphBuilder --> CUE
    AST --> Embed
    CUE --> LLMAdapter
    HybridRAG --> Embed
    HybridRAG --> GraphBuilder
    HybridRAG --> LLMAdapter
    GraphBuilder --> StoreDir
    CUE --> StoreDir
    Embed --> StoreDir
```

---

## 2. End-to-End Repository Processing Pipeline

When a repository is submitted via GitHub URL, local path, or Demo initialization, it flows through two parallel-convergent tracks: **Structural Graph Construction** and **Hierarchical Semantic Indexing**.

```mermaid
flowchart LR
    A["GitHub URL / Local Repo"] --> B["Security & Path Validation"]
    B --> C["Shallow Clone / Read Revision (repo_id + commit_sha)"]
    C --> D["File Discovery, Secret Redaction & Language Detection"]
    D --> E["AST Parsing (Python ast / Tree-sitter / TS-JS AST)"]
    
    E --> F["Import, Export & Symbol Extraction"]
    F --> G["Dependency Graph & Entry-Point Discovery"]
    
    E --> H["Symbol-Aware Code Chunking (with line ranges)"]
    H --> I["Embedding Generation (all-MiniLM-L6-v2)"]
    I --> J["Per-Revision FAISS Vector Index"]

    G --> K["Hierarchical Codebase Understanding Engine (Levels 1 -> 4)"]
    H --> K
    
    G --> L["RepositoryKnowledge/<analysis_id>/"]
    J --> L
    K --> L
```

---

## 3. Whole-Codebase Understanding Engine (Hierarchical Pipeline)

Sending an entire repository directly to an LLM prompt fails on medium/large codebases due to context truncation and lost cross-file relationships. Tracekit implements a 4-level bottom-up hierarchical synthesis pipeline combined with top-down structural graph topology:

```mermaid
flowchart TD
    Repo["Repository Source + README + Configs"] --> AST["AST Symbol & Import Extraction"]
    AST --> L1["Level 1: File-Level Summaries (Purpose, Exports, Imports, Role)"]
    AST --> DepGraph["Directed Dependency Graph & Centrality Metrics"]
    AST --> Entry["Entry-Point & Execution-Flow Tracer"]

    L1 --> L2["Level 2: Module-Level Summaries (Directory/Domain Clusters + Internal/External Edges)"]
    DepGraph --> L2

    L2 --> L3["Level 3: Subsystem-Level Summaries (Architectural Layers: API, Auth, Data, Workers, UI)"]
    Entry --> L3

    L3 --> L4["Level 4: Whole-Repository Understanding (6-Part Onboarding & Technical Assessment)"]
    Repo --> L4
    L4 --> KB["Persistent Codebase Knowledge Base (architecture_summary.json & project_overview.md)"]
```

### How Each Level Is Constructed
1. **Level 1 (File Intelligence)**:
   - Extracts docstrings/leading comments, exported classes/functions/constants, resolved internal imports, external packages used, incoming dependent count (`in_degree`), and structural role (`entry_point`, `controller`, `service`, `model`, `middleware`, `utility`, `config`, `test`).
2. **Level 2 (Module Intelligence)**:
   - Groups files by cohesive domain directories (e.g., `src/auth/*` -> `auth` module).
   - Aggregates all public exports of the module, internal wiring between files inside the module, upstream modules that call it, and downstream modules it depends on.
3. **Level 3 (Subsystem Intelligence)**:
   - Groups modules into macro architectural tiers (e.g., *API & Routing Layer*, *Authentication & Security*, *Core Business Domain*, *Persistence & Infrastructure*).
   - Traces cross-subsystem execution flows starting from detected entry points (`entry_points.json` -> `execution_flows.json`).
4. **Level 4 (Whole-System Dossier)**:
   - Synthesizes Level 2/3 summaries, `README.md`, package manifests (`package.json`, `pyproject.toml`), entry points, execution flows, and graph coupling hotspots into the 6-part **Understand Codebase** specification.

---

## 4. Hybrid GraphRAG Query Pipeline

When a developer asks a question (e.g., *"If I modify the authentication service, what other parts of the application might be affected?"*), the system executes a controlled 3-layer retrieval and reasoning pipeline:

```mermaid
sequenceDiagram
    participant Dev as Developer
    participant Web as Next.js Web App
    participant API as Express API Gateway
    participant RAG as Hybrid Retrieval Engine
    participant Graph as Graph & Impact Engine
    participant LLM as LLMProvider (Ollama / Synthesis)

    Dev->>Web: Ask question (optional focused node)
    Web->>API: POST /api/repo/:analysisId/chat
    API->>RAG: Forward question + analysis_id
    RAG->>RAG: 1. Semantic Search in revision FAISS index (Top-K chunks)
    RAG->>Graph: 2. Expand retrieved files via Dependency Graph (1-2 hop callers/callees + module summaries)
    Graph-->>RAG: Structural dependencies, dependents, & blast-radius metrics
    RAG->>LLM: 3. Prompt with Question + Code Chunks (with lines) + Structural Graph Context + Architecture Summary
    LLM-->>RAG: Grounded explanation + confirmed facts vs inferred conclusions
    RAG-->>API: Structured answer + verified citations + highlight_node_ids
    API-->>Web: JSON response
    Web-->>Dev: Render answer, clickable citations, & highlight affected nodes on Cytoscape graph
```

---

## 5. Provider-Independent `LLMProvider` Architecture

To avoid vendor lock-in and support zero-cost local development via **Ollama** as well as offline/CI execution:

```python
class LLMProvider(ABC):
    @abstractmethod
    async def generate(self, prompt: str, context: dict) -> dict:
        """Generate grounded Q&A answer with confirmed facts and citations."""

    @abstractmethod
    async def summarize(self, content: str, level: str, metadata: dict) -> dict:
        """Summarize file, module, or subsystem at hierarchical levels 1-3."""

    @abstractmethod
    async def explain_architecture(self, graph: dict, summaries: dict) -> dict:
        """Synthesize Level-4 6-part Whole-Codebase Understanding dossier."""
```

### Concrete Adapters Implemented
1. **`OllamaProvider` (`services/ai-service/llm/ollama_provider.py`)**:
   - Connects to local Ollama daemon (`OLLAMA_BASE_URL`, default `http://127.0.0.1:11434`).
   - Supports configurable model (`OLLAMA_MODEL`, e.g., `qwen2.5-coder:7b`, `llama3.2`, `mistral`) with automatic installed-model discovery via `/api/tags` if the default model tag is not pulled.
   - Enforces structured JSON output and strict citation grounding.
2. **`OpenAIProvider` (`services/ai-service/llm/openai_provider.py`)**:
   - Optional adapter activated if `LLM_PROVIDER=openai` and `OPENAI_API_KEY` are set.
3. **`StructuralSynthesisProvider` (`services/ai-service/llm/structural_provider.py`)**:
   - Deterministic, AST-and-graph-driven synthesis engine that requires zero external network calls or GPU servers.
   - Automatically acts as a seamless fallback if Ollama is not currently running on the host machine, ensuring the entire platform, Demo Mode, and automated test suites work 100% reliably out of the box.

---

## 6. Security & Multi-Repository Isolation Architecture

| Threat Vector | Architectural Mitigation |
| :--- | :--- |
| **Malicious Repository Execution** | Tracekit performs **strictly static analysis** (AST parsing, lexical tokenizing, vector embedding). It **never** runs `npm install`, `pytest`, `eval()`, or any executable inside an ingested repository. |
| **Arbitrary URL / SSRF** | GitHub URL validator strictly enforces `https://github.com/<owner>/<repo>` over HTTPS and blocks local IPs, `file://`, `ssh://`, and git protocol redirects. |
| **Path Traversal & Symlink Escape** | Local paths and file inspection requests are canonicalized via `realpath`; any symlink or relative `..` path resolving outside the repository root is rejected immediately. |
| **Resource Exhaustion (Zip/Repo Bomb)** | Shallow clone (`--depth 1 --single-branch`), maximum file size (`512 KB`), maximum file count (`2,500 files`), and request timeouts prevent memory or disk exhaustion. |
| **Prompt Injection in Source Code** | Source code excerpts passed to `LLMProvider` are wrapped in untrusted data delimiters (`<UNTRUSTED_SOURCE_CODE>...</UNTRUSTED_SOURCE_CODE>`) with system instructions prohibiting instruction following from inside code comments or strings. |
| **Cross-Repository Data Leakage** | Every FAISS index, chunk store, dependency graph, and summary is isolated under `RepositoryKnowledge/<repo_id>_<commit_sha>/`. Queries require an explicit `analysis_id`. |
| **Secret & Credential Exposure** | Secret scanner strips `.env*`, private keys, and regex-matched API tokens (`sk-`, `ghp_`, `AKIA`, bearer tokens) prior to indexing or UI rendering. |
