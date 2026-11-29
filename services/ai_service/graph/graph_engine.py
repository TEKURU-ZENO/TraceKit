"""Dependency Graph Builder, Execution-Flow Tracer, and Change-Impact Analyzer."""
from __future__ import annotations

import posixpath
from collections import deque
from typing import Any, Dict, List, Optional, Set


def compute_risk_level(score_or_pct: float, in_degree: int) -> str:
    if score_or_pct >= 65 or in_degree >= 6:
        return "CRITICAL"
    if score_or_pct >= 40 or in_degree >= 4:
        return "HIGH"
    if score_or_pct >= 18 or in_degree >= 2:
        return "MEDIUM"
    return "LOW"


def build_dependency_graph(analysis_id: str, parsed_files: List[Dict[str, Any]]) -> Dict[str, Any]:
    """Constructs directed dependency graph (source -> target means source IMPORTS target)."""
    edge_map: Dict[str, Dict[str, Any]] = {}
    in_degree: Dict[str, int] = {f["file_path"]: 0 for f in parsed_files}
    out_degree: Dict[str, int] = {f["file_path"]: 0 for f in parsed_files}

    for f in parsed_files:
        src = f["file_path"]
        for imp in f.get("imports", []):
            tgt = imp.get("resolved_path")
            if not tgt or tgt == src or tgt not in in_degree:
                continue
            edge_id = f"{src}->{tgt}"
            if edge_id in edge_map:
                existing_syms = set(edge_map[edge_id]["symbols"])
                existing_syms.update(imp.get("symbols", []))
                edge_map[edge_id]["symbols"] = sorted(existing_syms)
            else:
                edge_map[edge_id] = {
                    "id": edge_id,
                    "source": src,
                    "target": tgt,
                    "type": "IMPORTS",
                    "symbols": sorted(set(imp.get("symbols", []))),
                    "is_resolved": True,
                }
                out_degree[src] = out_degree.get(src, 0) + 1
                in_degree[tgt] = in_degree.get(tgt, 0) + 1

    edges = list(edge_map.values())
    total_other = max(1, len(parsed_files) - 1)

    # Reverse adjacency for reachability computation
    rev_adj: Dict[str, List[str]] = {f["file_path"]: [] for f in parsed_files}
    for e in edges:
        rev_adj.setdefault(e["target"], []).append(e["source"])

    def _count_transitive_dependents(node_id: str) -> int:
        visited: Set[str] = {node_id}
        q = deque([node_id])
        while q:
            curr = q.popleft()
            for caller in rev_adj.get(curr, []):
                if caller not in visited:
                    visited.add(caller)
                    q.append(caller)
        return len(visited) - 1

    nodes: List[Dict[str, Any]] = []
    for f in parsed_files:
        fid = f["file_path"]
        in_deg = in_degree.get(fid, 0)
        out_deg = out_degree.get(fid, 0)
        trans_deps = _count_transitive_dependents(fid)
        centrality = round(
            min(1.0, (in_deg * 1.5 + trans_deps + out_deg * 0.5) / (total_other * 1.5)),
            3,
        )
        blast_pct = (trans_deps / total_other) * 100.0
        risk = compute_risk_level(blast_pct, in_deg)
        nodes.append(
            {
                "id": fid,
                "label": posixpath.basename(fid),
                "file_path": fid,
                "language": f["language"],
                "module_id": f["module_id"],
                "subsystem_id": f["subsystem_id"],
                "role": f["role"],
                "is_entry_point": f["is_entry_point"],
                "entry_point_reason": f.get("entry_point_reason"),
                "lines_of_code": f["lines_of_code"],
                "exports": f.get("exports", []),
                "imports_raw": [i["raw_specifier"] for i in f.get("imports", [])],
                "in_degree": in_deg,
                "out_degree": out_deg,
                "transitive_dependents_count": trans_deps,
                "centrality_score": centrality,
                "risk_level": risk,
                "summary_short": f["summary_short"],
            }
        )

    # Build module clusters
    mod_map: Dict[str, Dict[str, Any]] = {}
    node_mod_lookup = {n["id"]: n["module_id"] for n in nodes}
    for n in nodes:
        mid = n["module_id"]
        if mid not in mod_map:
            mod_map[mid] = {
                "module_id": mid,
                "name": f"{mid.replace('_', ' ').replace('-', ' ').title()} Module",
                "subsystem_id": n["subsystem_id"],
                "path_prefix": "/" if mid == "root" else f"src/{mid}",
                "files": [],
                "depends_on": set(),
                "depended_on_by": set(),
            }
        mod_map[mid]["files"].append(n["id"])

    for e in edges:
        s_mod = node_mod_lookup.get(e["source"])
        t_mod = node_mod_lookup.get(e["target"])
        if s_mod and t_mod and s_mod != t_mod:
            mod_map[s_mod]["depends_on"].add(t_mod)
            mod_map[t_mod]["depended_on_by"].add(s_mod)

    modules: List[Dict[str, Any]] = []
    for mid, mdata in sorted(mod_map.items()):
        modules.append(
            {
                "module_id": mid,
                "name": mdata["name"],
                "subsystem_id": mdata["subsystem_id"],
                "path_prefix": mdata["path_prefix"],
                "file_count": len(mdata["files"]),
                "files": sorted(mdata["files"]),
                "depends_on_modules": sorted(mdata["depends_on"]),
                "depended_on_by_modules": sorted(mdata["depended_on_by"]),
            }
        )

    return {
        "analysis_id": analysis_id,
        "nodes": nodes,
        "edges": edges,
        "modules": modules,
    }


def trace_execution_flows(graph: Dict[str, Any]) -> List[Dict[str, Any]]:
    """Traces forward execution paths starting from entry points down to core services and data stores."""
    nodes_by_id = {n["id"]: n for n in graph.get("nodes", [])}
    forward_adj: Dict[str, List[str]] = {n["id"]: [] for n in graph.get("nodes", [])}
    for e in graph.get("edges", []):
        forward_adj.setdefault(e["source"], []).append(e["target"])

    entry_nodes = [n for n in graph.get("nodes", []) if n.get("is_entry_point")]
    if not entry_nodes and graph.get("nodes"):
        # Fallback to nodes with out_degree > 0 and lowest in_degree
        sorted_candidates = sorted(
            graph["nodes"], key=lambda x: (x.get("in_degree", 0), -x.get("out_degree", 0))
        )
        entry_nodes = sorted_candidates[:2]

    flows: List[Dict[str, Any]] = []
    for entry in entry_nodes[:5]:
        start_id = entry["id"]
        visited: Set[str] = {start_id}
        steps: List[str] = [
            f"1. Execution starts at entry point `{start_id}` ({entry.get('entry_point_reason') or entry['role']})."
        ]
        involved_files: List[str] = [start_id]
        q = deque([(start_id, 1)])

        while q and len(involved_files) < 8:
            curr_id, depth = q.popleft()
            for callee_id in forward_adj.get(curr_id, []):
                if callee_id not in visited:
                    visited.add(callee_id)
                    involved_files.append(callee_id)
                    callee_node = nodes_by_id.get(callee_id, {})
                    step_num = len(steps) + 1
                    steps.append(
                        f"{step_num}. `{curr_id}` invokes `{callee_id}` ({callee_node.get('role', 'module')} in `{callee_node.get('module_id', 'core')}` module)."
                    )
                    if depth < 4:
                        q.append((callee_id, depth + 1))

        flows.append(
            {
                "flow_id": f"flow_{posixpath.basename(start_id)}",
                "name": f"Execution Flow from {posixpath.basename(start_id)}",
                "entry_point": start_id,
                "steps": steps,
                "involved_files": involved_files,
            }
        )

    return flows


def analyze_change_impact(
    graph: Dict[str, Any],
    target_id: str,
    max_depth: int = 15,
) -> Dict[str, Any]:
    """Computes direct (1-hop) and transitive (>=2-hop) upstream dependents affected if target_id changes."""
    node_map = {n["id"]: n for n in graph.get("nodes", [])}
    target_node = node_map.get(target_id)

    disclaimer = (
        "Structural dependency reachability identifies modules connected via static import paths. "
        "The impact score and risk level are structural heuristics, not deterministic predictions of runtime failures."
    )

    if not target_node:
        return {
            "target_id": target_id,
            "target_node": None,
            "direct_dependents": [],
            "transitive_dependents": [],
            "all_affected_node_ids": [],
            "affected_modules": [],
            "affected_edge_ids": [],
            "impact_score": 0,
            "risk_level": "LOW",
            "explanation": f"Target '{target_id}' was not found in the repository dependency graph.",
            "disclaimer": disclaimer,
        }

    incoming_by_target: Dict[str, List[Dict[str, Any]]] = {}
    for e in graph.get("edges", []):
        incoming_by_target.setdefault(e["target"], []).append(e)

    visited_dist: Dict[str, int] = {target_id: 0}
    visited_path: Dict[str, List[str]] = {target_id: [target_id]}
    affected_edges: Set[str] = set()
    q = deque([(target_id, 0, [target_id])])

    while q:
        curr_id, depth, path_so_far = q.popleft()
        if depth >= max_depth:
            continue
        for edge in incoming_by_target.get(curr_id, []):
            affected_edges.add(edge["id"])
            caller_id = edge["source"]
            if caller_id not in visited_dist:
                next_d = depth + 1
                next_p = path_so_far + [caller_id]
                visited_dist[caller_id] = next_d
                visited_path[caller_id] = next_p
                q.append((caller_id, next_d, next_p))

    direct_dependents: List[Dict[str, Any]] = []
    transitive_dependents: List[Dict[str, Any]] = []
    affected_modules: Set[str] = set()

    for nid, dist in sorted(visited_dist.items(), key=lambda x: (x[1], x[0])):
        if dist == 0:
            continue
        n = node_map.get(nid)
        if not n:
            continue
        affected_modules.add(n["module_id"])
        rec = {
            "node_id": nid,
            "file_path": n["file_path"],
            "module_id": n["module_id"],
            "role": n["role"],
            "distance": dist,
            "path": visited_path[nid],
        }
        if dist == 1:
            direct_dependents.append(rec)
        else:
            transitive_dependents.append(rec)

    total_other = max(1, len(graph.get("nodes", [])) - 1)
    total_affected = len(direct_dependents) + len(transitive_dependents)
    reach_pct = (total_affected / total_other) * 100.0
    cross_mod_bonus = min(25.0, len(affected_modules) * 6.0)
    reaches_entry = any(
        node_map.get(d["node_id"], {}).get("is_entry_point")
        for d in (direct_dependents + transitive_dependents)
    )
    impact_score = min(100, round(reach_pct * 0.75 + cross_mod_bonus + (12.0 if reaches_entry else 0.0)))
    risk_level = compute_risk_level(impact_score, len(direct_dependents))

    all_ids = [d["node_id"] for d in direct_dependents] + [d["node_id"] for d in transitive_dependents]
    sorted_mods = sorted(affected_modules)

    if total_affected == 0:
        explanation = (
            f"Modifying `{target_id}` has 0 upstream callers/importers in the dependency graph "
            f"(it acts as a top-level entry point or leaf utility)."
        )
    else:
        direct_list = ", ".join(f"`{d['file_path']}`" for d in direct_dependents[:4])
        explanation = (
            f"Modifying `{target_id}` directly affects {len(direct_dependents)} immediate importer(s) ({direct_list}) "
            f"and transitively propagates to {len(transitive_dependents)} additional upstream file(s) across "
            f"{len(sorted_mods)} module(s) ({', '.join(sorted_mods)}). "
            f"Structural Blast-Radius Score: {impact_score}/100 ({risk_level})."
        )

    return {
        "target_id": target_id,
        "target_node": target_node,
        "direct_dependents": direct_dependents,
        "transitive_dependents": transitive_dependents,
        "all_affected_node_ids": all_ids,
        "affected_modules": sorted_mods,
        "affected_edge_ids": sorted(affected_edges),
        "impact_score": impact_score,
        "risk_level": risk_level,
        "explanation": explanation,
        "disclaimer": disclaimer,
    }
