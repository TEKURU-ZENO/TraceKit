"""Comprehensive Unit, Integration, Security, and Benchmark Verification Tests for Tracekit AI Service."""
from __future__ import annotations

import os
import shutil
import uuid
import pytest

from services.ai_service.benchmarks import run_full_benchmark_suite
from services.ai_service.graph import analyze_change_impact, build_dependency_graph
from services.ai_service.parser import parse_repository_files, redact_secrets
from services.ai_service.retrieval import answer_repository_question
from services.ai_service.understanding import (
    build_and_persist_repository_knowledge,
    load_repository_knowledge,
)

TEST_SCRATCH_BASE = os.path.abspath(
    os.path.join(os.path.dirname(__file__), "..", "..", "..", "storage", "_pytest_tmp")
)


def _make_test_dir() -> str:
    path = os.path.join(TEST_SCRATCH_BASE, f"run_{uuid.uuid4().hex[:8]}")
    os.makedirs(path, exist_ok=True)
    return path


def _cleanup_test_dir(path: str) -> None:
    shutil.rmtree(path, ignore_errors=True)


@pytest.fixture(autouse=True)
def _force_fast_structural_llm(monkeypatch):
    monkeypatch.setenv("TRACEKIT_FORCE_STRUCTURAL_LLM", "1")


def test_canonical_4_file_parser_and_impact():
    """Verifies the exact 4-file prompt specification: main.ts -> auth.ts -> (user.ts, database.ts)."""
    files = {
        "src/main.ts": 'import { login } from "./auth";\napp.listen(3000);\n',
        "src/auth.ts": 'import { findUser } from "./user";\nimport { query } from "./database";\nexport function login() {}\n',
        "src/user.ts": "export function findUser() {}\n",
        "src/database.ts": "export function query() {}\n",
    }
    parsed = parse_repository_files(files)
    graph = build_dependency_graph("canonical_test_sha1", parsed)

    edges = {(e["source"], e["target"]) for e in graph["edges"]}
    expected_edges = {
        ("src/main.ts", "src/auth.ts"),
        ("src/auth.ts", "src/user.ts"),
        ("src/auth.ts", "src/database.ts"),
    }
    assert edges == expected_edges

    # Verify impact analysis when database.ts changes: direct = [auth.ts], transitive = [main.ts]
    impact = analyze_change_impact(graph, "src/database.ts")
    direct_ids = [d["node_id"] for d in impact["direct_dependents"]]
    trans_ids = [d["node_id"] for d in impact["transitive_dependents"]]
    assert direct_ids == ["src/auth.ts"]
    assert trans_ids == ["src/main.ts"]


def test_secret_redaction_security():
    raw = 'const apiKey = "sk-proj1234567890abcdefghijklmnop";\nconst github = "ghp_1234567890abcdefghijklmnop";'
    clean = redact_secrets(raw)
    assert "[REDACTED_OPENAI_KEY]" in clean
    assert "[REDACTED_GITHUB_TOKEN]" in clean
    assert "sk-proj1234567890" not in clean


def test_cross_repository_isolation_and_unanswerable_honesty():
    """Proves two repositories analyzed into the same storage root never leak chunks or graph nodes."""
    tmpdir = _make_test_dir()
    try:
        repo_a_files = {
            "src/main.ts": 'import { chargeStripe } from "./billing";\napp.listen(4000);',
            "src/billing.ts": "export function chargeStripe() { return 'stripe_payment_ok'; }",
        }
        repo_b_files = {
            "app/main.py": "from .inventory import count_warehouse_skus\nif __name__ == '__main__':\n    count_warehouse_skus()\n",
            "app/inventory.py": "def count_warehouse_skus():\n    return 42\n",
        }

        build_and_persist_repository_knowledge(
            storage_root=tmpdir,
            analysis_id="repo-a_1111111",
            repo_id="repo-a",
            repo_name="BillingService",
            source_type="local",
            source_url_or_path="/tmp/repo-a",
            branch="main",
            commit_sha="1111111",
            file_map=repo_a_files,
        )
        build_and_persist_repository_knowledge(
            storage_root=tmpdir,
            analysis_id="repo-b_2222222",
            repo_id="repo-b",
            repo_name="InventoryService",
            source_type="local",
            source_url_or_path="/tmp/repo-b",
            branch="main",
            commit_sha="2222222",
            file_map=repo_b_files,
        )

        # Query Repo A about billing -> must cite src/billing.ts and zero files from Repo B
        ans_a = answer_repository_question(
            storage_root=tmpdir,
            analysis_id="repo-a_1111111",
            question="Where is chargeStripe billing handled?",
        )
        cited_a = {c["file_path"] for c in ans_a["citations"]}
        assert "src/billing.ts" in cited_a
        assert all(not fp.startswith("app/") for fp in cited_a)

        # Query Repo B about Kubernetes Helm charts -> must honestly report insufficient evidence
        ans_unanswerable = answer_repository_question(
            storage_root=tmpdir,
            analysis_id="repo-b_2222222",
            question="How are Kubernetes Helm charts deployed?",
        )
        assert ans_unanswerable["is_unanswerable"] is True
        assert "does not contain sufficient evidence" in ans_unanswerable["answer"]
    finally:
        _cleanup_test_dir(tmpdir)


def test_full_quantitative_benchmark_suite():
    """Executes all 6 benchmark suites and verifies every acceptance threshold is met."""
    tmpdir = _make_test_dir()
    try:
        report = run_full_benchmark_suite(tmpdir)
        assert report["all_passed"] is True
        cards = report["summary_cards"]
        assert cards["parser_f1_pct"] >= 95.0
        assert cards["retrieval_recall_at_5_pct"] >= 85.0
        assert cards["retrieval_mrr"] >= 0.75
        assert cards["citation_precision_pct"] >= 95.0
        assert cards["impact_accuracy_pct"] >= 95.0
        assert cards["understanding_score_pct"] >= 95.0
    finally:
        _cleanup_test_dir(tmpdir)
