"""FastAPI entrypoint for the Tracekit AI, AST Parser, and Whole-Codebase Understanding Service."""
from __future__ import annotations

import json
import os
from contextlib import asynccontextmanager
from typing import Any, Dict, List, Optional

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from .benchmarks import run_full_benchmark_suite
from .graph import analyze_change_impact
from .llm import get_llm_provider
from .parser import discover_repository_files
from .retrieval import answer_repository_question
from .understanding import (
    build_and_persist_repository_knowledge,
    list_all_analyzed_repositories,
    load_repository_knowledge,
)
from .understanding.demo_repository import (
    DEMO_ANALYSIS_ID,
    DEMO_COMMIT_SHA,
    DEMO_REPO_ID,
    DEMO_REPO_NAME,
    DEMO_REPOSITORY_FILES,
)

WORKSPACE_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
STORAGE_ROOT = os.environ.get("TRACEKIT_STORAGE_DIR", os.path.join(WORKSPACE_ROOT, "storage"))


class AnalyzeDirectoryRequest(BaseModel):
    analysis_id: str
    repo_id: str
    name: str
    source_type: str = "local"
    source_url_or_path: str
    branch: str = "main"
    commit_sha: str = "head"
    directory_path: Optional[str] = None
    files_override: Optional[Dict[str, str]] = None


class ImpactRequest(BaseModel):
    target_id: str
    max_depth: int = Field(default=15, ge=1, le=50)


class ChatRequest(BaseModel):
    question: str
    focused_node_id: Optional[str] = None
    top_k: int = Field(default=5, ge=1, le=15)


def ensure_demo_and_benchmarks_initialized() -> None:
    """Seeds the preloaded Demo Mode repository and initial benchmark evaluation report if absent."""
    os.makedirs(STORAGE_ROOT, exist_ok=True)
    demo_meta = os.path.join(
        STORAGE_ROOT, "RepositoryKnowledge", DEMO_ANALYSIS_ID, "repository_metadata.json"
    )
    bench_report = os.path.join(STORAGE_ROOT, "benchmarks", "latest_report.json")
    if not os.path.exists(demo_meta) or not os.path.exists(bench_report):
        run_full_benchmark_suite(STORAGE_ROOT)


@asynccontextmanager
async def lifespan(app: FastAPI):
    ensure_demo_and_benchmarks_initialized()
    yield


app = FastAPI(
    title="Tracekit AI & Whole-Codebase Understanding Engine",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
async def health_check() -> Dict[str, Any]:
    provider = get_llm_provider()
    return {
        "status": "ok",
        "service": "tracekit-ai-service",
        "storage_root": STORAGE_ROOT,
        "llm_provider": provider.provider_name,
        "demo_analysis_id": DEMO_ANALYSIS_ID,
    }


@app.get("/repositories")
async def get_repositories() -> Dict[str, Any]:
    ensure_demo_and_benchmarks_initialized()
    repos = list_all_analyzed_repositories(STORAGE_ROOT)
    return {
        "repositories": repos,
        "active_demo_id": DEMO_ANALYSIS_ID,
    }


@app.post("/analyze")
async def analyze_repository(req: AnalyzeDirectoryRequest) -> Dict[str, Any]:
    if req.source_type == "demo":
        file_map = DEMO_REPOSITORY_FILES
    elif req.files_override is not None:
        file_map = req.files_override
    elif req.directory_path:
        real_dir = os.path.realpath(req.directory_path)
        if not os.path.isdir(real_dir):
            raise HTTPException(status_code=400, detail=f"Directory not found: {req.directory_path}")
        file_map = discover_repository_files(real_dir)
    else:
        raise HTTPException(status_code=400, detail="Either directory_path or files_override is required.")

    if not file_map:
        raise HTTPException(
            status_code=400,
            detail="No supported source files (.ts, .tsx, .js, .jsx, .py, .json, .md) discovered in repository.",
        )

    result = build_and_persist_repository_knowledge(
        storage_root=STORAGE_ROOT,
        analysis_id=req.analysis_id,
        repo_id=req.repo_id,
        repo_name=req.name,
        source_type=req.source_type,
        source_url_or_path=req.source_url_or_path,
        branch=req.branch,
        commit_sha=req.commit_sha,
        file_map=file_map,
    )
    return {
        "analysis_id": result["analysis_id"],
        "metadata": result["metadata"],
    }


@app.get("/repo/{analysis_id}/overview")
async def get_repo_overview(analysis_id: str) -> Dict[str, Any]:
    ensure_demo_and_benchmarks_initialized()
    knowledge = load_repository_knowledge(STORAGE_ROOT, analysis_id)
    if not knowledge:
        raise HTTPException(status_code=404, detail=f"Repository analysis '{analysis_id}' not found.")

    graph = knowledge["graph"]
    nodes = graph.get("nodes", [])
    top_central = sorted(
        nodes,
        key=lambda n: (n.get("transitive_dependents_count", 0), n.get("in_degree", 0)),
        reverse=True,
    )[:6]

    return {
        "metadata": knowledge["metadata"],
        "entry_points": knowledge["entry_points"],
        "top_central_nodes": top_central,
        "modules": graph.get("modules", []),
        "subsystems": knowledge["subsystem_summaries"],
    }


@app.get("/repo/{analysis_id}/graph")
async def get_repo_graph(
    analysis_id: str,
    module: Optional[str] = Query(default=None),
    language: Optional[str] = Query(default=None),
    role: Optional[str] = Query(default=None),
    search: Optional[str] = Query(default=None),
) -> Dict[str, Any]:
    ensure_demo_and_benchmarks_initialized()
    knowledge = load_repository_knowledge(STORAGE_ROOT, analysis_id)
    if not knowledge:
        raise HTTPException(status_code=404, detail=f"Repository analysis '{analysis_id}' not found.")

    graph = knowledge["graph"]
    nodes = graph.get("nodes", [])
    edges = graph.get("edges", [])

    if any([module, language, role, search]):
        filtered_nodes = []
        for n in nodes:
            if module and module != "all" and n.get("module_id") != module:
                continue
            if language and language != "all" and n.get("language") != language:
                continue
            if role and role != "all" and n.get("role") != role:
                continue
            if search:
                q = search.lower()
                haystack = f"{n['file_path']} {n.get('module_id', '')} {' '.join(n.get('exports', []))}".lower()
                if q not in haystack:
                    continue
            filtered_nodes.append(n)

        keep_ids = {n["id"] for n in filtered_nodes}
        filtered_edges = [
            e for e in edges if e["source"] in keep_ids and e["target"] in keep_ids
        ]
        return {
            "analysis_id": analysis_id,
            "nodes": filtered_nodes,
            "edges": filtered_edges,
            "modules": graph.get("modules", []),
        }

    return graph


@app.get("/repo/{analysis_id}/understand")
async def get_repo_understanding(analysis_id: str) -> Dict[str, Any]:
    ensure_demo_and_benchmarks_initialized()
    knowledge = load_repository_knowledge(STORAGE_ROOT, analysis_id)
    if not knowledge:
        raise HTTPException(status_code=404, detail=f"Repository analysis '{analysis_id}' not found.")

    return {
        "analysis_id": analysis_id,
        "metadata": knowledge["metadata"],
        "architecture_summary": knowledge["architecture_summary"],
        "module_summaries": knowledge["module_summaries"],
        "subsystem_summaries": knowledge["subsystem_summaries"],
        "execution_flows": knowledge["execution_flows"],
        "entry_points": knowledge["entry_points"],
        "project_overview_md": knowledge["project_overview_md"],
    }


@app.get("/repo/{analysis_id}/file")
async def get_repo_file_detail(
    analysis_id: str,
    path: str = Query(..., description="Repository-relative file path"),
) -> Dict[str, Any]:
    ensure_demo_and_benchmarks_initialized()
    knowledge = load_repository_knowledge(STORAGE_ROOT, analysis_id)
    if not knowledge:
        raise HTTPException(status_code=404, detail=f"Repository analysis '{analysis_id}' not found.")

    norm_path = path.replace("\\", "/").lstrip("/")
    if ".." in norm_path:
        raise HTTPException(status_code=400, detail="Invalid file path.")

    file_sum = next(
        (fs for fs in knowledge["file_summaries"] if fs["file_path"] == norm_path),
        None,
    )
    if not file_sum:
        raise HTTPException(status_code=404, detail=f"File '{norm_path}' not found in analysis '{analysis_id}'.")

    source_code = knowledge.get("source_snapshots", {}).get(norm_path, "")
    return {
        "analysis_id": analysis_id,
        "file_summary": file_sum,
        "source_preview": source_code,
    }


@app.post("/repo/{analysis_id}/impact")
async def compute_repo_impact(analysis_id: str, req: ImpactRequest) -> Dict[str, Any]:
    ensure_demo_and_benchmarks_initialized()
    knowledge = load_repository_knowledge(STORAGE_ROOT, analysis_id)
    if not knowledge:
        raise HTTPException(status_code=404, detail=f"Repository analysis '{analysis_id}' not found.")

    return analyze_change_impact(
        graph=knowledge["graph"],
        target_id=req.target_id,
        max_depth=req.max_depth,
    )


@app.post("/repo/{analysis_id}/chat")
async def chat_with_repository(analysis_id: str, req: ChatRequest) -> Dict[str, Any]:
    ensure_demo_and_benchmarks_initialized()
    try:
        return answer_repository_question(
            storage_root=STORAGE_ROOT,
            analysis_id=analysis_id,
            question=req.question,
            focused_node_id=req.focused_node_id,
            top_k=req.top_k,
        )
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@app.get("/benchmarks/latest")
async def get_latest_benchmarks() -> Dict[str, Any]:
    ensure_demo_and_benchmarks_initialized()
    bench_path = os.path.join(STORAGE_ROOT, "benchmarks", "latest_report.json")
    with open(bench_path, "r", encoding="utf-8") as f:
        return json.load(f)


@app.post("/benchmarks/run")
def trigger_benchmarks() -> Dict[str, Any]:
    return run_full_benchmark_suite(STORAGE_ROOT)
