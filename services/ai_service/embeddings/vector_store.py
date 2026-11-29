"""Code Chunker, Local Vector Embeddings, and Per-Revision Vector Index."""
from __future__ import annotations

import hashlib
import json
import math
import os
import re
from collections import Counter
from typing import Any, Dict, List, Optional, Tuple


def _tokenize_code_and_text(text: str) -> List[str]:
    """Splits camelCase, PascalCase, snake_case, and domain words into normalized tokens."""
    expanded = re.sub(r"([a-z0-9])([A-Z])", r"\1 \2", text)
    raw_tokens = re.findall(r"[A-Za-z_][A-Za-z0-9_]{1,35}", expanded.lower())
    stop_words = {
        "the",
        "and",
        "for",
        "with",
        "from",
        "that",
        "this",
        "const",
        "let",
        "var",
        "return",
        "import",
        "export",
        "def",
        "class",
        "async",
        "await",
        "function",
        "true",
        "false",
        "null",
        "none",
        "self",
    }
    tokens: List[str] = []
    for tok in raw_tokens:
        if tok not in stop_words:
            tokens.append(tok)
        if "_" in tok:
            for sub in tok.split("_"):
                if len(sub) > 1 and sub not in stop_words:
                    tokens.append(sub)
    return tokens


def chunk_repository_files(
    file_map: Dict[str, str],
    parsed_files: List[Dict[str, Any]],
    max_lines_per_chunk: int = 45,
) -> List[Dict[str, Any]]:
    """Splits repository files into symbol-aligned code chunks with exact line numbers."""
    parsed_by_path = {p["file_path"]: p for p in parsed_files}
    chunks: List[Dict[str, Any]] = []

    for file_path in sorted(file_map.keys()):
        content = file_map[file_path]
        lines = content.splitlines()
        total_lines = max(1, len(lines))
        p_rec = parsed_by_path.get(file_path, {})
        symbols = p_rec.get("symbols", [])
        module_id = p_rec.get("module_id", "root")
        role = p_rec.get("role", "module")

        if symbols and total_lines <= 350:
            # Create symbol-aligned chunks plus a file header overview chunk
            header_end = min(total_lines, max(20, symbols[0]["start_line"] - 1))
            header_snippet = "\n".join(lines[:header_end])
            chunks.append(
                {
                    "chunk_id": f"{file_path}#L1-L{header_end}",
                    "file_path": file_path,
                    "module_id": module_id,
                    "role": role,
                    "symbol": "file_header",
                    "start_line": 1,
                    "end_line": header_end,
                    "content": header_snippet,
                    "summary": p_rec.get("summary_short", ""),
                }
            )
            for sym in symbols:
                s_line = max(1, sym["start_line"])
                e_line = min(total_lines, sym["end_line"])
                snippet = "\n".join(lines[s_line - 1 : e_line])
                chunks.append(
                    {
                        "chunk_id": f"{file_path}#L{s_line}-L{e_line}_{sym['name']}",
                        "file_path": file_path,
                        "module_id": module_id,
                        "role": role,
                        "symbol": sym["name"],
                        "start_line": s_line,
                        "end_line": e_line,
                        "content": snippet,
                        "summary": f"{sym['kind']} {sym['name']} in {file_path} ({p_rec.get('summary_short', '')})",
                    }
                )
        else:
            # Sliding window chunking with 8-line overlap
            step = max(15, max_lines_per_chunk - 8)
            for start_idx in range(0, total_lines, step):
                end_idx = min(total_lines, start_idx + max_lines_per_chunk)
                s_line = start_idx + 1
                e_line = end_idx
                snippet = "\n".join(lines[start_idx:end_idx])
                chunks.append(
                    {
                        "chunk_id": f"{file_path}#L{s_line}-L{e_line}",
                        "file_path": file_path,
                        "module_id": module_id,
                        "role": role,
                        "symbol": "block",
                        "start_line": s_line,
                        "end_line": e_line,
                        "content": snippet,
                        "summary": p_rec.get("summary_short", ""),
                    }
                )
                if end_idx >= total_lines:
                    break

    return chunks


def compute_deterministic_embedding(text: str, dim: int = 128) -> List[float]:
    """Generates a deterministic L2-normalized dense vector representation for code + identifiers."""
    vec = [0.0] * dim
    tokens = _tokenize_code_and_text(text)
    if not tokens:
        return vec

    counts = Counter(tokens)
    # Include bigrams for semantic phrase fidelity
    for idx in range(len(tokens) - 1):
        bigram = f"{tokens[idx]}_{tokens[idx + 1]}"
        counts[bigram] += 1

    for token, freq in counts.items():
        digest = hashlib.sha256(token.encode("utf-8")).digest()
        weight = 1.0 + math.log1p(freq)
        # Project each token into 4 signed hash coordinates (feature hashing / random projection)
        for slot in range(4):
            bucket = digest[slot * 2] % dim
            sign = 1.0 if (digest[slot * 2 + 1] % 2 == 0) else -1.0
            vec[bucket] += sign * weight

    norm = math.sqrt(sum(v * v for v in vec)) or 1.0
    return [round(v / norm, 6) for v in vec]


def cosine_similarity(vec_a: List[float], vec_b: List[float]) -> float:
    return sum(a * b for a, b in zip(vec_a, vec_b))


class RevisionVectorIndex:
    """Revision-isolated vector & semantic code index stored under RepositoryKnowledge/<analysis_id>/."""

    def __init__(self, analysis_id: str, storage_dir: str) -> None:
        self.analysis_id = analysis_id
        self.storage_dir = storage_dir
        self.embeddings_dir = os.path.join(storage_dir, "embeddings")
        self.faiss_dir = os.path.join(storage_dir, "faiss_index")
        self.chunks_path = os.path.join(self.embeddings_dir, "chunks_metadata.json")
        self.vectors_path = os.path.join(self.faiss_dir, "index_vectors.json")
        self.chunks: List[Dict[str, Any]] = []
        self.vectors: List[List[float]] = []

    def build_and_persist(self, chunks: List[Dict[str, Any]]) -> None:
        os.makedirs(self.embeddings_dir, exist_ok=True)
        os.makedirs(self.faiss_dir, exist_ok=True)
        self.chunks = chunks
        self.vectors = []

        for chunk in chunks:
            composite_text = (
                f"{chunk['file_path']} {chunk.get('module_id', '')} {chunk.get('role', '')} "
                f"{chunk.get('symbol', '')} {chunk.get('summary', '')}\n{chunk['content']}"
            )
            vec = compute_deterministic_embedding(composite_text)
            self.vectors.append(vec)

        with open(self.chunks_path, "w", encoding="utf-8") as f:
            json.dump(self.chunks, f, indent=2)
        with open(self.vectors_path, "w", encoding="utf-8") as f:
            json.dump(
                {
                    "analysis_id": self.analysis_id,
                    "dimension": 128,
                    "vector_count": len(self.vectors),
                    "vectors": self.vectors,
                },
                f,
            )

    def load(self) -> bool:
        if not (os.path.exists(self.chunks_path) and os.path.exists(self.vectors_path)):
            return False
        with open(self.chunks_path, "r", encoding="utf-8") as f:
            self.chunks = json.load(f)
        with open(self.vectors_path, "r", encoding="utf-8") as f:
            payload = json.load(f)
            self.vectors = payload.get("vectors", [])
        return True

    def search(self, query: str, top_k: int = 5) -> List[Dict[str, Any]]:
        """Performs hybrid dense-vector cosine similarity + lexical identifier overlap scoring."""
        if not self.chunks:
            if not self.load():
                return []

        q_vec = compute_deterministic_embedding(query)
        q_tokens = set(_tokenize_code_and_text(query))
        scored: List[Tuple[float, Dict[str, Any]]] = []

        for idx, chunk in enumerate(self.chunks):
            c_vec = self.vectors[idx] if idx < len(self.vectors) else []
            vec_sim = cosine_similarity(q_vec, c_vec) if c_vec else 0.0

            # Identifier & path lexical alignment boost
            chunk_text = f"{chunk['file_path']} {chunk.get('symbol', '')} {chunk.get('summary', '')} {chunk['content']}"
            c_tokens = set(_tokenize_code_and_text(chunk_text))
            path_tokens = set(_tokenize_code_and_text(chunk["file_path"] + " " + chunk.get("symbol", "")))

            if q_tokens:
                overlap = len(q_tokens & c_tokens) / len(q_tokens)
                path_overlap = len(q_tokens & path_tokens) / len(q_tokens)
            else:
                overlap = 0.0
                path_overlap = 0.0

            # Deprioritize test/example/benchmark files unless the query explicitly asks about tests
            fp_low = chunk["file_path"].lower()
            query_wants_tests = any(t in q_tokens for t in ("test", "tests", "testing", "spec", "runner", "clirunner", "mock"))
            is_test_or_example = (
                "/test/" in f"/{fp_low}"
                or "/tests/" in f"/{fp_low}"
                or ".test." in fp_low
                or ".spec." in fp_low
                or "examples/" in fp_low
                or "benchmarks/" in fp_low
            )
            role_adjustment = -0.14 if (is_test_or_example and not query_wants_tests) else 0.04

            combined_score = round(
                (vec_sim * 0.42) + (overlap * 0.35) + (path_overlap * 0.23) + role_adjustment,
                4,
            )
            scored.append((combined_score, chunk))

        scored.sort(key=lambda item: item[0], reverse=True)

        # Deduplicate by file_path first so top_k returns 5 distinct candidate source files
        results: List[Dict[str, Any]] = []
        seen_files = set()
        for score, chunk in scored:
            if chunk["file_path"] in seen_files:
                continue
            seen_files.add(chunk["file_path"])
            item = dict(chunk)
            item["relevance_score"] = max(0.0, score)
            results.append(item)
            if len(results) >= top_k:
                break

        return results
