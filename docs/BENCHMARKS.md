# Engineering Validation & Benchmarking Specification
## Tracekit — Measuring Codebase Intelligence Quantitatively

---

## 1. Validation Philosophy

A developer tool cannot claim that "the AI works well" based on anecdotal demos. Tracekit validates every subsystem across **five testing levels** (Unit, Integration, End-to-End, Security, and Regression) and **six quantitative benchmark suites** executed against fixed, reproducible gold-standard datasets.

All benchmark runs persist timestamped JSON reports to `storage/benchmarks/latest_report.json` and `storage/benchmarks/history/`, which are loaded directly by the in-app **Evaluation Dashboard (`/benchmarks`)**—never hardcoded UI numbers.

---

## 2. The Six Benchmark Suites & Mathematical Definitions

### Benchmark 1 — Structural Code Parsing Accuracy
**Question**: *How accurately does our AST parser reconstruct the repository's true file and module dependencies?*

Given a benchmark corpus with manually verified gold-standard directed edges $E_{\text{gold}}$ and parser-predicted directed edges $E_{\text{pred}}$:
- $TP = |E_{\text{pred}} \cap E_{\text{gold}}|$ (True Positives: correctly identified dependencies)
- $FP = |E_{\text{pred}} \setminus E_{\text{gold}}|$ (False Positives: spuriously predicted dependencies)
- $FN = |E_{\text{gold}} \setminus E_{\text{pred}}|$ (False Negatives: missed actual dependencies)

$$Precision = \frac{TP}{TP + FP}$$

$$Recall = \frac{TP}{TP + FN}$$

$$F1 = 2 \cdot \frac{Precision \cdot Recall}{Precision + Recall}$$

$$\text{File Coverage} = \frac{\text{Successfully Parsed Source Files}}{\text{Total Valid Source Files in Repository}}$$

| Metric | Acceptance Target | Granularity |
| :--- | :--- | :--- |
| **Edge Precision** | $\ge 95.0\%$ | Measured per-language (TypeScript, JavaScript, Python) & overall |
| **Edge Recall** | $\ge 90.0\%$ | Measured per-language & overall |
| **Edge F1 Score** | $\ge 92.0\%$ | Measured per-language & overall |
| **File Discovery Coverage** | $\ge 98.0\%$ | Overall |

---

### Benchmark 2 — Semantic Retrieval Quality
**Question**: *When an engineer asks a natural-language question, does the retrieval engine surface the exact source files and code chunks needed to answer it?*

Evaluated over a gold-standard query dataset $Q$, where each query $q \in Q$ has a verified set of relevant source files $R_q$ and the system returns a ranked top-$K$ list $L_q = [d_1, d_2, \dots, d_K]$ ($K = 5$):

$$\text{Recall@5} = \frac{1}{|Q|} \sum_{q \in Q} \frac{|L_q \cap R_q|}{|R_q|}$$

$$\text{Precision@5} = \frac{1}{|Q|} \sum_{q \in Q} \frac{|L_q \cap R_q|}{5}$$

$$\text{MRR (Mean Reciprocal Rank)} = \frac{1}{|Q|} \sum_{q \in Q} \frac{1}{\text{rank}_q}$$

where $\text{rank}_q$ is the 1-based position of the first relevant file in $L_q$ ($\frac{1}{\text{rank}_q} = 0$ if none in top $K$).

$$\text{nDCG@5} = \frac{1}{|Q|} \sum_{q \in Q} \frac{\text{DCG}_q@5}{\text{IDCG}_q@5}, \quad \text{DCG}_q@5 = \sum_{i=1}^{5} \frac{\mathbb{I}(d_i \in R_q)}{\log_2(i + 1)}$$

| Metric | Acceptance Target |
| :--- | :--- |
| **Recall@5** | $\ge 85.0\%$ |
| **Mean Reciprocal Rank (MRR)** | $\ge 0.75$ |
| **nDCG@5** | $\ge 0.80$ |

---

### Benchmark 3 — AI Answer Quality & Citation Groundedness
**Question**: *Does the assistant produce factually accurate, complete explanations grounded in cited files, and does it refuse to hallucinate on unanswerable questions?*

Evaluated across answerable architectural/implementation queries AND deliberately unanswerable negative-control queries (e.g., asking about blockchain smart contracts or Kubernetes operators in a repository that has neither):

- **Factual Correctness**: Fraction of required reference facts present in the generated response.
- **Citation Precision**: Fraction of cited files in `response.citations` that genuinely contain supporting evidence for the claim.
- **Groundedness Rate**: Fraction of claims supported by retrieved source chunks or confirmed dependency edges.
- **Unsupported Claim Rate**: $1 - \text{Groundedness Rate}$.
- **Unanswerable Refusal Accuracy**: Percentage of negative-control queries where the assistant explicitly states that the repository does not contain evidence for the queried feature.

| Metric | Acceptance Target |
| :--- | :--- |
| **Factual Correctness** | $\ge 85.0\%$ |
| **Citation Precision** | $\ge 95.0\%$ |
| **Groundedness** | $\ge 90.0\%$ |
| **Unsupported Claims** | $\le 5.0\%$ |
| **Unanswerable Honesty Rate** | $100.0\%$ |

---

### Benchmark 4 — Change-Impact Analysis Accuracy
**Question**: *Given a modification to target module $u$, does the Impact Engine accurately identify all directly and transitively affected modules?*

Let $A_{\text{gold}}(u) = \{v \in V \mid v \neq u \text{ and } v \to^* u \text{ in } G_{\text{gold}}\}$ be the true set of upstream dependent files that directly or transitively import $u$, and let $A_{\text{pred}}(u)$ be the Impact Engine's predicted affected nodes:

$$\text{Impact Precision} = \frac{|A_{\text{pred}}(u) \cap A_{\text{gold}}(u)|}{|A_{\text{pred}}(u)|}, \quad \text{Impact Recall} = \frac{|A_{\text{pred}}(u) \cap A_{\text{gold}}(u)|}{|A_{\text{gold}}(u)|}$$

| Metric | Acceptance Target |
| :--- | :--- |
| **Affected-Node Precision** | $\ge 95.0\%$ (100% on gold-standard graph reachability) |
| **Affected-Node Recall** | $\ge 95.0\%$ (100% on gold-standard graph reachability) |
| **False-Negative Rate** | $\le 5.0\%$ |

---

### Benchmark 5 — Whole-Codebase Understanding Validation
**Question**: *Does the Hierarchical Codebase Understanding Engine accurately reconstruct the repository's purpose, architecture, module responsibilities, tech stack, and end-to-end execution flows?*

Evaluated against gold-standard repository dossiers across 7 dimensions:
1. **Project Identification**: Accurately identifies domain and primary application purpose.
2. **Architecture Reconstruction**: Identifies all major subsystems and inter-module relationships.
3. **Module Responsibilities**: Matches each directory module to its true functional role.
4. **Execution-Flow Tracing**: Reconstructs valid ordered paths from entry points (`routes.ts` / `main.py`) through services to data stores.
5. **Technology Stack Detection**: Accurately detects languages, frameworks, and storage engines without hallucinating unused tools.
6. **Evidence Grounding**: Every section in `architecture_summary.json` cites valid existing repository files.
7. **Unknown Handling**: Explicitly flags missing documentation or unconfigured areas in `06 — Technical Assessment`.

| Metric | Acceptance Target |
| :--- | :--- |
| **Composite Whole-Codebase Understanding Score** | $\ge 90.0\%$ |
| **Section File-Citation Validity** | $100.0\%$ |

---

### Benchmark 6 — Performance, Latency & Scalability
**Question**: *How fast and memory-efficiently does the platform process repositories of increasing scale?*

Measured across synthetic and real repositories at four scale tiers (Small: ~25–100 files, Medium: ~500 files, Large: ~2,000 files, Stress: 5,000+ files):
- **Ingestion & File Discovery Time (ms)**
- **AST Parsing & Graph Construction Time (ms)**
- **Chunking, Embedding & FAISS Index Time (ms)**
- **Retrieval Latency (ms)** vs. **LLM Generation Latency (ms)** (recorded separately so external LLM token speed is never conflated with retrieval engine speed).
- **Peak Memory Delta (MB)** and **Failure Rate (%)**.

---

## 3. Running the Benchmark Suite

The benchmark runner can be executed via:
1. **CLI**:
   ```bash
   python -m services.ai_service.benchmarks.run_benchmarks
   ```
2. **API**:
   ```bash
   POST /api/benchmarks/run
   ```
3. **Web UI**:
   Navigate to `/benchmarks` (**Evaluation Dashboard**) and click **Run Verification Suite** to execute live validation and inspect per-category breakdowns.
