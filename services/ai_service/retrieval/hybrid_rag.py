"""Hybrid GraphRAG Retrieval Engine combining revision vector search + dependency graph neighborhood."""
from __future__ import annotations

import os
import re
import time
from typing import Any, Dict, List, Optional

from ..embeddings import RevisionVectorIndex
from ..graph import analyze_change_impact
from ..llm import LLMProvider, get_llm_provider
from ..understanding import load_repository_knowledge

UNANSWERABLE_DOMAIN_KEYWORDS = {
    "kubernetes",
    "helm",
    "terraform",
    "solidity",
    "blockchain",
    "ethereum",
    "smart_contract",
    "cuda",
    "webgl",
    "unity3d",
    "graphql_federation",
    "kafka_consumer_group",
}


def _check_if_unanswerable(
    question: str,
    retrieved_chunks: List[Dict[str, Any]],
    all_files: List[str],
    source_snapshots: Dict[str, str],
) -> bool:
    """Detects when a question asks about technologies or features completely absent from the repository."""
    if not retrieved_chunks:
        return True

    q_lower = question.lower()
    full_corpus_lower = " ".join(all_files).lower() + " " + " ".join(list(source_snapshots.values())[:40]).lower()

    for kw in UNANSWERABLE_DOMAIN_KEYWORDS:
        phrase = kw.replace("_", " ")
        if phrase in q_lower and phrase not in full_corpus_lower:
            return True

    # Also check if specific technical nouns in query have zero presence in codebase and very low relevance score
    top_score = retrieved_chunks[0].get("relevance_score", 0.0)
    if top_score < 0.08:
        return True

    return False


def answer_repository_question(
    storage_root: str,
    analysis_id: str,
    question: str,
    focused_node_id: Optional[str] = None,
    top_k: int = 5,
    llm_provider: Optional[LLMProvider] = None,
) -> Dict[str, Any]:
    """Executes the 3-layer Hybrid GraphRAG pipeline: Semantic Vector Search + Dependency Graph + LLM Reasoning."""
    t_start = time.perf_counter()
    provider = llm_provider or get_llm_provider()

    knowledge = load_repository_knowledge(storage_root, analysis_id)
    if not knowledge:
        raise ValueError(f"Analysis revision '{analysis_id}' not found.")

    repo_store_dir = os.path.join(storage_root, "RepositoryKnowledge", analysis_id)
    vector_index = RevisionVectorIndex(analysis_id=analysis_id, storage_dir=repo_store_dir)

    # Layer 1: Semantic Retrieval from per-revision vector index
    search_query = f"{question} {focused_node_id}" if focused_node_id else question
    retrieved_chunks = vector_index.search(search_query, top_k=top_k)

    graph = knowledge["graph"]
    all_file_paths = [n["file_path"] for n in graph.get("nodes", [])]
    source_snapshots = knowledge.get("source_snapshots", {})

    # If user explicitly focused a node or mentioned an exact filename in the prompt, ensure its chunk is prioritized
    mentioned_file: Optional[str] = focused_node_id if focused_node_id in all_file_paths else None
    if not mentioned_file:
        q_low = question.lower()
        for fp in all_file_paths:
            base = fp.split("/")[-1].lower()
            stem = base.split(".")[0].lower()
            if base in q_low or (len(stem) >= 4 and stem in q_low):
                mentioned_file = fp
                break

    if mentioned_file:
        # Boost or prepend chunk from mentioned file
        matching = [c for c in vector_index.chunks if c["file_path"] == mentioned_file]
        if matching:
            boosted = dict(matching[0])
            boosted["relevance_score"] = max(
                0.92,
                (retrieved_chunks[0]["relevance_score"] + 0.05) if retrieved_chunks else 0.92,
            )
            retrieved_chunks = [boosted] + [
                c for c in retrieved_chunks if c["chunk_id"] != boosted["chunk_id"]
            ][: top_k - 1]

    is_unanswerable = _check_if_unanswerable(
        question=question,
        retrieved_chunks=retrieved_chunks,
        all_files=all_file_paths,
        source_snapshots=source_snapshots,
    )

    # Layer 2: Structural Dependency Graph Context & Blast Radius
    primary_file = (
        retrieved_chunks[0]["file_path"]
        if (retrieved_chunks and not is_unanswerable)
        else None
    )
    graph_context: Dict[str, Any] = {}
    highlight_node_ids: List[str] = []

    if primary_file:
        impact = analyze_change_impact(graph, primary_file, max_depth=8)
        outgoing_deps = [
            e["target"] for e in graph.get("edges", []) if e["source"] == primary_file
        ]
        direct_deps = [d["file_path"] for d in impact.get("direct_dependents", [])]
        trans_deps = [d["file_path"] for d in impact.get("transitive_dependents", [])]

        graph_context = {
            "primary_file": primary_file,
            "outgoing_dependencies": outgoing_deps,
            "direct_dependents": direct_deps,
            "transitive_dependents": trans_deps,
            "affected_modules": impact.get("affected_modules", []),
            "impact_score": impact.get("impact_score", 0),
            "risk_level": impact.get("risk_level", "LOW"),
        }

        for fp in [primary_file] + [c["file_path"] for c in retrieved_chunks[:3]] + direct_deps[:4] + outgoing_deps[:3]:
            if fp not in highlight_node_ids:
                highlight_node_ids.append(fp)

    retrieval_latency_ms = round((time.perf_counter() - t_start) * 1000, 2)

    # Layer 3: LLM Reasoning & Citation Grounding
    t_gen = time.perf_counter()
    llm_result = provider.generate(
        prompt=question,
        context={
            "chunks": [] if is_unanswerable else retrieved_chunks,
            "graph_context": graph_context,
            "architecture_summary": knowledge.get("architecture_summary", {}),
            "is_unanswerable": is_unanswerable,
        },
    )
    generation_latency_ms = round((time.perf_counter() - t_gen) * 1000, 2)

    citations: List[Dict[str, Any]] = []
    if not is_unanswerable:
        seen_files_lines = set()
        for c in retrieved_chunks[:4]:
            key = (c["file_path"], c["start_line"], c["end_line"])
            if key in seen_files_lines:
                continue
            seen_files_lines.add(key)
            citations.append(
                {
                    "file_path": c["file_path"],
                    "start_line": c["start_line"],
                    "end_line": c["end_line"],
                    "symbol": c.get("symbol", "block"),
                    "module_id": c.get("module_id", "root"),
                    "snippet": "\n".join(c["content"].splitlines()[:10]),
                    "relevance_score": round(float(c.get("relevance_score", 0.0)), 4),
                }
            )

    return {
        "analysis_id": analysis_id,
        "question": question,
        "answer": llm_result["answer"],
        "confirmed_facts": llm_result["confirmed_facts"],
        "inferred_conclusions": llm_result["inferred_conclusions"],
        "citations": citations,
        "highlight_node_ids": [] if is_unanswerable else highlight_node_ids,
        "graph_context": graph_context,
        "is_unanswerable": is_unanswerable,
        "provider_used": llm_result.get("provider_used", provider.provider_name),
        "retrieval_latency_ms": retrieval_latency_ms,
        "generation_latency_ms": generation_latency_ms,
    }
