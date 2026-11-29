# Engineering Validation & Benchmarking Specification
## Tracekit — Non-Self-Referential Multi-Repository Evaluation

---

## 1. Why Self-Referential Benchmarks Fail (And How We Fixed It)

Evaluating a codebase intelligence platform solely on a synthetic reference repository that the authors wrote themselves produces artificial ~100% scores that prove nothing about real-world software engineering performance.

To establish credible, reproducible engineering evidence, Tracekit evaluates its **AST Parser**, **Semantic Retrieval Engine**, **Citation Grounding**, and **Change-Impact Reachability Engine** against **five real, unmodified external GitHub repositories** spanning JavaScript, TypeScript, and Python, compared against an **independent deep-AST + `tsconfig` package-alias ground-truth oracle**:

| Repository | Commit SHA | Language | Architecture & Edge-Case Profile | Evaluated Source Files | Oracle Ground-Truth Edges |
| :--- | :--- | :--- | :--- | :---: | :---: |
| **[`expressjs/express`](https://github.com/expressjs/express)** | `43fca52` | JavaScript | CommonJS `require()` graph, middleware & router prototypes | 142 | 154 |
| **[`colinhacks/zod`](https://github.com/colinhacks/zod)** | `d40c329` | TypeScript | Multi-version monorepo (`v3`, `v4/core`, `v4/classic`, `v4/mini`), multiline barrel re-exports | 160 | 451 |
| **[`pallets/click`](https://github.com/pallets/click)** | `08b803c` | Python | `src/click` package layout, PEP 562 `__getattr__` lazy exports, nested CLI examples | 91 | 175 |
| **[`encode/httpx`](https://github.com/encode/httpx)** | `e347fb5` | Python | `if TYPE_CHECKING:` cyclic type imports, function-scoped lazy CLI `_main` imports | 60 | 123 |
| **[`pmndrs/zustand`](https://github.com/pmndrs/zustand)** | `5d66d53` | TypeScript | `tsconfig.json` self-referencing package aliases (`import from 'zustand/vanilla'`) | 51 | 69 |
| **Total Corpus** | **5 Repos** | **JS / TS / Py** | **Real-world open-source production codebases** | **504** | **972** |

All corpus snapshots and oracle edges are committed in [`storage/benchmarks/real_repos_corpus.json`](file:///c:/Users/Dev%20Mehta/Desktop/Tracekit/storage/benchmarks/real_repos_corpus.json), and the measured report is persisted in [`storage/benchmarks/latest_report.json`](file:///c:/Users/Dev%20Mehta/Desktop/Tracekit/storage/benchmarks/latest_report.json).

---

## 2. Measured Real-Repository Results (504 Files, 972 Oracle Edges)

| Repository | Commit | TP | FP | FN | Parser Precision | Parser Recall | Parser F1 | Retrieval Recall@5 | Retrieval MRR | Change-Impact F1 |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **`expressjs/express`** | `43fca52` | 154 | 0 | 0 | 100.0% | 100.0% | **100.0%** | 100.0% | 0.867 | **100.0%** |
| **`colinhacks/zod`** | `d40c329` | 442 | 2 | 9 | 99.55% | 98.00% | **98.77%** | 36.7% | 0.367 | **99.05%** |
| **`pallets/click`** | `08b803c` | 158 | 0 | 17 | 100.0% | 90.29% | **94.89%** | 80.0% | 0.700 | **91.50%** |
| **`encode/httpx`** | `e347fb5` | 114 | 0 | 9 | 100.0% | 92.68% | **96.20%** | 93.3% | 0.900 | **90.53%** |
| **`pmndrs/zustand`** | `5d66d53` | 34 | 0 | 35 | 100.0% | 49.28% | **66.02%** | 90.0% | 0.900 | **53.66%** |
| **Global Corpus Aggregate** | **5 Repos** | **902** | **2** | **70** | **99.78%** | **92.80%** | **96.16%** | **80.00%** | **0.747** | **86.95%** |

### Per-Language AST Dependency Reconstruction
- **JavaScript (`expressjs/express`)**: Precision **100.0%**, Recall **100.0%**, F1 **100.0%** (`154 TP, 0 FP, 0 FN`)
- **TypeScript (`colinhacks/zod` + `pmndrs/zustand`)**: Precision **99.58%**, Recall **91.54%**, F1 **95.39%** (`476 TP, 2 FP, 44 FN`)
- **Python (`pallets/click` + `encode/httpx`)**: Precision **100.0%**, Recall **91.28%**, F1 **95.44%** (`272 TP, 0 FP, 26 FN`)

---

## 3. Documented Static-Analysis Failure Modes (Why Scores Are Not 100%)

A credible benchmark documents *why* its parser and retrieval engine miss specific edges or files on real codebases:

1. **Failure Mode 1 — `tsconfig.json` Package Self-Alias Imports (`pmndrs/zustand`: 49.28% Recall, 66.02% F1)**:
   - *Evidence*: `examples/demo/src/App.jsx -> src/index.ts` and `tests/basic.test.tsx -> src/vanilla.ts` (`35 FN` edges).
   - *Root Cause*: Zustand's tests and demo files import `"zustand"` and `"zustand/vanilla"` by package name rather than relative paths (`../src/vanilla`), relying on `tsconfig.json` `"paths"` mapping `"zustand/*": ["./src/*"]`. Because our fast lexical resolver currently resolves relative (`./`, `../`), `@/`, and `src/` prefixes without parsing custom per-repo `tsconfig.json` path alias tables, it classifies `"zustand/vanilla"` as an external npm package.
2. **Failure Mode 2 — Function-Scoped Lazy Imports & `if TYPE_CHECKING:` Guards (`encode/httpx`: 92.68% Recall, 96.20% F1)**:
   - *Evidence*: `httpx/__init__.py -> httpx/_main.py` and `httpx/_exceptions.py -> httpx/_models.py` (`9 FN` edges).
   - *Root Cause*: To avoid circular imports at runtime and keep CLI startup fast unless `httpx.main()` is invoked, HTTPX places `from ._main import main` inside `def main():` and places model type imports inside `if typing.TYPE_CHECKING:` blocks. Because `_parse_python_ast` iterates top-level module statements (`ast.iter_child_nodes(tree)`), nested function/conditional imports are not emitted into the top-level static import graph.
3. **Failure Mode 3 — Nested Sub-Package Relative Path Ambiguity & PEP 562 `__getattr__` (`pallets/click`: 90.29% Recall, 94.89% F1)**:
   - *Evidence*: `examples/complex/complex/commands/cmd_init.py -> examples/complex/complex/cli.py` and `src/click/__init__.py -> src/click/parser.py` (`17 FN` edges).
   - *Root Cause*: Click's `src/click/__init__.py` uses PEP 562 module `__getattr__` to lazily expose deprecated `OptionParser` from `.parser` at runtime inside a function body, and `examples/complex` imports `complex.cli` assuming `examples/complex` is on `PYTHONPATH`.
4. **Failure Mode 4 — Monorepo Version Twin Disambiguation in Retrieval (`colinhacks/zod`: 36.7% Recall@5)**:
   - *Evidence*: Zod v4 houses three parallel directory trees (`packages/zod/src/v3/`, `packages/zod/src/v4/core/`, `packages/zod/src/v4/classic/`, and `packages/zod/src/v4/mini/`) that each contain identically named files (`schemas.ts`, `checks.ts`, `errors.ts`, `parse.ts`).
   - *Root Cause*: When querying for *"Where are string and number validation checks like minLength and multipleOf implemented?"*, vector + identifier search ranks `v3/types.ts`, `v4/mini/schemas.ts`, and `v4/core/util.ts` alongside `v4/core/checks.ts`, splitting Top-5 slots across version twins.
5. **Failure Mode 5 — Barrel `index.ts` Shadowing (`colinhacks/zod`: 2 False Positives)**:
   - *Evidence*: `packages/zod/src/v4/classic/checks.ts -> packages/zod/src/v4/core/index.ts` (`2 FP` edges).
   - *Root Cause*: When a file imports `"../core/index.js"`, the candidate list resolves both the directory barrel `core/index.ts` and individual submodule re-exports.

---

## 4. Mathematical Definitions of the Six Benchmark Suites

### Suite 1 — Structural Code Parsing Accuracy
Given oracle ground-truth edges $E_{\text{gold}}$ and parser-predicted edges $E_{\text{pred}}$:
$$Precision = \frac{|E_{\text{pred}} \cap E_{\text{gold}}|}{|E_{\text{pred}}|}, \quad Recall = \frac{|E_{\text{pred}} \cap E_{\text{gold}}|}{|E_{\text{gold}}|}, \quad F1 = \frac{2 \cdot Precision \cdot Recall}{Precision + Recall}$$

### Suite 2 — Semantic Retrieval Quality
Evaluated over 25 architectural queries across the 5 external GitHub repositories ($K = 5$):
$$\text{Recall@5} = \frac{1}{|Q|} \sum_{q \in Q} \frac{|L_q \cap R_q|}{|R_q|}, \quad \text{MRR} = \frac{1}{|Q|} \sum_{q \in Q} \frac{1}{\text{rank}_q}, \quad \text{nDCG@5} = \frac{1}{|Q|} \sum_{q \in Q} \frac{\text{DCG}_q@5}{\text{IDCG}_q@5}$$

### Suite 3 — Citation Precision, Groundedness & Unanswerable Honesty
- **Answer Correctness (`88.0%`)**: Percentage of queries across the 5 repositories where at least one ground-truth implementation file is retrieved and cited in the response.
- **Citation Precision (`81.33%`)**: Fraction of cited files in Top-3 citations that belong to the target module or ground-truth file set.
- **Unanswerable Refusal Accuracy (`100.0%`)**: Negative-control queries asking about absent technologies (e.g., Kubernetes Helm charts or Solidity smart contracts) must be refused with zero hallucinated file citations.

### Suite 4 — Multi-Hop Change-Impact Reachability Accuracy
Given target module $u$ in each real repository (`lib/utils.js` in Express, `v4/core/schemas.ts` in Zod, `src/click/core.py` in Click, `httpx/_models.py` in HTTPX, `src/vanilla.ts` in Zustand), compares reverse-BFS reachability $A_{\text{pred}}(u)$ on the parser's graph against true reachability $A_{\text{gold}}(u)$ on the oracle graph (**Global Impact F1: `86.95%`**).
