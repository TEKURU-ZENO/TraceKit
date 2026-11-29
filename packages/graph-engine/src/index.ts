import type { ArchitecturalRole, ParsedFileRecord } from "@tracekit/parser";
import type { SupportedLanguage } from "@tracekit/config";

export type RiskLevel = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";

export interface GraphNode {
  id: string;
  label: string;
  file_path: string;
  language: SupportedLanguage;
  module_id: string;
  subsystem_id: string;
  role: ArchitecturalRole;
  is_entry_point: boolean;
  entry_point_reason?: string;
  lines_of_code: number;
  exports: string[];
  imports_raw: string[];
  in_degree: number;
  out_degree: number;
  centrality_score: number;
  risk_level: RiskLevel;
  summary_short: string;
}

export interface GraphEdge {
  id: string;
  source: string;
  target: string;
  type: "IMPORTS";
  symbols: string[];
  is_resolved: boolean;
}

export interface ModuleCluster {
  module_id: string;
  name: string;
  subsystem_id: string;
  path_prefix: string;
  file_count: number;
  files: string[];
  depends_on_modules: string[];
  depended_on_by_modules: string[];
}

export interface DependencyGraph {
  analysis_id: string;
  nodes: GraphNode[];
  edges: GraphEdge[];
  modules: ModuleCluster[];
}

export interface ImpactDependentNode {
  node_id: string;
  file_path: string;
  module_id: string;
  role: ArchitecturalRole;
  distance: number; // 1 = direct dependent, >=2 = transitive dependent
  path: string[];
}

export interface ChangeImpactResult {
  target_id: string;
  target_node: GraphNode | null;
  direct_dependents: ImpactDependentNode[];
  transitive_dependents: ImpactDependentNode[];
  all_affected_node_ids: string[];
  affected_modules: string[];
  affected_edge_ids: string[];
  impact_score: number; // 0 - 100 structural blast-radius heuristic
  risk_level: RiskLevel;
  explanation: string;
  disclaimer: string;
}

export function computeRiskLevel(scoreOrRatio: number, inDegree: number): RiskLevel {
  if (scoreOrRatio >= 65 || inDegree >= 6) return "CRITICAL";
  if (scoreOrRatio >= 40 || inDegree >= 4) return "HIGH";
  if (scoreOrRatio >= 18 || inDegree >= 2) return "MEDIUM";
  return "LOW";
}

/**
 * Builds a complete directed DependencyGraph from parsed file records.
 * Edge convention: source -> target means source IMPORTS / DEPENDS ON target.
 */
export function buildDependencyGraph(
  analysisId: string,
  parsedFiles: ParsedFileRecord[]
): DependencyGraph {
  const edgeMap = new Map<string, GraphEdge>();
  const inDegreeMap = new Map<string, number>();
  const outDegreeMap = new Map<string, number>();

  for (const file of parsedFiles) {
    inDegreeMap.set(file.filePath, 0);
    outDegreeMap.set(file.filePath, 0);
  }

  for (const file of parsedFiles) {
    for (const imp of file.imports) {
      if (!imp.resolvedPath || imp.resolvedPath === file.filePath) continue;
      const edgeId = `${file.filePath}->${imp.resolvedPath}`;
      const existing = edgeMap.get(edgeId);
      if (existing) {
        const mergedSyms = Array.from(new Set([...existing.symbols, ...imp.symbols]));
        existing.symbols = mergedSyms;
      } else {
        edgeMap.set(edgeId, {
          id: edgeId,
          source: file.filePath,
          target: imp.resolvedPath,
          type: "IMPORTS",
          symbols: imp.symbols,
          is_resolved: true,
        });
        outDegreeMap.set(file.filePath, (outDegreeMap.get(file.filePath) || 0) + 1);
        inDegreeMap.set(
          imp.resolvedPath,
          (inDegreeMap.get(imp.resolvedPath) || 0) + 1
        );
      }
    }
  }

  const edges = Array.from(edgeMap.values());
  const totalNodes = Math.max(1, parsedFiles.length - 1);

  // Build temp reverse adjacency for transitive reachability calculation per node
  const reverseAdj = new Map<string, string[]>();
  for (const edge of edges) {
    const list = reverseAdj.get(edge.target) || [];
    list.push(edge.source);
    reverseAdj.set(edge.target, list);
  }

  function countTransitiveDependents(startId: string): number {
    const visited = new Set<string>();
    const queue = [startId];
    visited.add(startId);
    while (queue.length > 0) {
      const curr = queue.shift()!;
      for (const caller of reverseAdj.get(curr) || []) {
        if (!visited.has(caller)) {
          visited.add(caller);
          queue.push(caller);
        }
      }
    }
    return visited.size - 1;
  }

  const nodes: GraphNode[] = parsedFiles.map((file) => {
    const inDeg = inDegreeMap.get(file.filePath) || 0;
    const outDeg = outDegreeMap.get(file.filePath) || 0;
    const transitiveDeps = countTransitiveDependents(file.filePath);
    const centralityScore = Number(
      Math.min(1, (inDeg * 1.5 + transitiveDeps + outDeg * 0.5) / (totalNodes * 1.5)).toFixed(3)
    );
    const blastPct = (transitiveDeps / totalNodes) * 100;
    const riskLevel = computeRiskLevel(blastPct, inDeg);
    const parts = file.filePath.split("/");
    const label = parts[parts.length - 1] || file.filePath;

    return {
      id: file.filePath,
      label,
      file_path: file.filePath,
      language: file.language,
      module_id: file.moduleId,
      subsystem_id: file.subsystemId,
      role: file.role,
      is_entry_point: file.isEntryPoint,
      entry_point_reason: file.entryPointReason,
      lines_of_code: file.linesOfCode,
      exports: file.exports,
      imports_raw: file.imports.map((i) => i.rawSpecifier),
      in_degree: inDeg,
      out_degree: outDeg,
      centrality_score: centralityScore,
      risk_level: riskLevel,
      summary_short: file.summaryShort,
    };
  });

  // Aggregate module clusters
  const moduleGroup = new Map<
    string,
    {
      subsystem_id: string;
      files: string[];
      dependsOn: Set<string>;
      dependedOnBy: Set<string>;
    }
  >();

  const nodeModuleLookup = new Map<string, string>();
  for (const node of nodes) {
    nodeModuleLookup.set(node.id, node.module_id);
    if (!moduleGroup.has(node.module_id)) {
      moduleGroup.set(node.module_id, {
        subsystem_id: node.subsystem_id,
        files: [],
        dependsOn: new Set(),
        dependedOnBy: new Set(),
      });
    }
    moduleGroup.get(node.module_id)!.files.push(node.id);
  }

  for (const edge of edges) {
    const srcMod = nodeModuleLookup.get(edge.source);
    const tgtMod = nodeModuleLookup.get(edge.target);
    if (srcMod && tgtMod && srcMod !== tgtMod) {
      moduleGroup.get(srcMod)?.dependsOn.add(tgtMod);
      moduleGroup.get(tgtMod)?.dependedOnBy.add(srcMod);
    }
  }

  const modules: ModuleCluster[] = Array.from(moduleGroup.entries()).map(
    ([modId, data]) => ({
      module_id: modId,
      name: `${modId.charAt(0).toUpperCase() + modId.slice(1)} Module`,
      subsystem_id: data.subsystem_id,
      path_prefix: modId === "root" ? "/" : `src/${modId}`,
      file_count: data.files.length,
      files: data.files,
      depends_on_modules: Array.from(data.dependsOn),
      depended_on_by_modules: Array.from(data.dependedOnBy),
    })
  );

  return {
    analysis_id: analysisId,
    nodes,
    edges,
    modules,
  };
}

/**
 * Computes direct and transitive Change-Impact Analysis via reverse BFS traversal.
 * If node `targetId` is modified, any file `u` with a directed path `u ->* targetId`
 * is structurally downstream of the change and potentially impacted.
 */
export function analyzeChangeImpact(
  graph: DependencyGraph,
  targetId: string,
  maxDepth = 15
): ChangeImpactResult {
  const nodeMap = new Map<string, GraphNode>();
  for (const n of graph.nodes) {
    nodeMap.set(n.id, n);
  }

  const targetNode = nodeMap.get(targetId) || null;
  if (!targetNode) {
    return {
      target_id: targetId,
      target_node: null,
      direct_dependents: [],
      transitive_dependents: [],
      all_affected_node_ids: [],
      affected_modules: [],
      affected_edge_ids: [],
      impact_score: 0,
      risk_level: "LOW",
      explanation: `Target '${targetId}' was not found in the dependency graph.`,
      disclaimer:
        "Structural dependency reachability identifies files connected via import edges; it is a structural heuristic, not a guarantee of a runtime regression.",
    };
  }

  // Reverse adjacency list: target -> [sources that import target]
  const incomingEdgesByTarget = new Map<string, GraphEdge[]>();
  for (const edge of graph.edges) {
    const arr = incomingEdgesByTarget.get(edge.target) || [];
    arr.push(edge);
    incomingEdgesByTarget.set(edge.target, arr);
  }

  const visitedDistance = new Map<string, number>();
  const visitedPath = new Map<string, string[]>();
  const affectedEdgesSet = new Set<string>();

  const queue: Array<{ id: string; depth: number; path: string[] }> = [
    { id: targetId, depth: 0, path: [targetId] },
  ];
  visitedDistance.set(targetId, 0);

  while (queue.length > 0) {
    const current = queue.shift()!;
    if (current.depth >= maxDepth) continue;

    const incoming = incomingEdgesByTarget.get(current.id) || [];
    for (const edge of incoming) {
      affectedEdgesSet.add(edge.id);
      const dependentId = edge.source;
      if (!visitedDistance.has(dependentId)) {
        const nextDepth = current.depth + 1;
        const nextPath = [...current.path, dependentId];
        visitedDistance.set(dependentId, nextDepth);
        visitedPath.set(dependentId, nextPath);
        queue.push({ id: dependentId, depth: nextDepth, path: nextPath });
      }
    }
  }

  const directDependents: ImpactDependentNode[] = [];
  const transitiveDependents: ImpactDependentNode[] = [];
  const affectedModulesSet = new Set<string>();

  for (const [nodeId, dist] of visitedDistance.entries()) {
    if (dist === 0) continue;
    const node = nodeMap.get(nodeId);
    if (!node) continue;
    affectedModulesSet.add(node.module_id);
    const record: ImpactDependentNode = {
      node_id: nodeId,
      file_path: node.file_path,
      module_id: node.module_id,
      role: node.role,
      distance: dist,
      path: visitedPath.get(nodeId) || [targetId, nodeId],
    };
    if (dist === 1) {
      directDependents.push(record);
    } else {
      transitiveDependents.push(record);
    }
  }

  const totalOtherNodes = Math.max(1, graph.nodes.length - 1);
  const totalAffected = directDependents.length + transitiveDependents.length;
  const reachabilityPct = (totalAffected / totalOtherNodes) * 100;
  const crossModuleBonus = Math.min(25, affectedModulesSet.size * 6);
  const entryPointAffected = [...directDependents, ...transitiveDependents].some(
    (d) => nodeMap.get(d.node_id)?.is_entry_point
  );
  const rawScore =
    reachabilityPct * 0.75 +
    crossModuleBonus +
    (entryPointAffected ? 12 : 0);
  const impactScore = Math.min(100, Math.round(rawScore));
  const riskLevel = computeRiskLevel(impactScore, directDependents.length);

  const affectedModules = Array.from(affectedModulesSet);
  const allAffectedNodeIds = [
    ...directDependents.map((d) => d.node_id),
    ...transitiveDependents.map((d) => d.node_id),
  ];

  const explanation =
    totalAffected === 0
      ? `Modifying '${targetNode.file_path}' has 0 upstream callers/importers in the static dependency graph (leaf/entry file).`
      : `Modifying '${targetNode.file_path}' directly affects ${directDependents.length} file(s) (${directDependents
          .map((d) => d.file_path)
          .slice(0, 4)
          .join(", ")}) and transitively reaches ${transitiveDependents.length} additional upstream file(s) across ${affectedModules.length} module(s) (${affectedModules.join(", ")}). Structural Impact Score: ${impactScore}/100 (${riskLevel}).`;

  return {
    target_id: targetId,
    target_node: targetNode,
    direct_dependents: directDependents,
    transitive_dependents: transitiveDependents,
    all_affected_node_ids: allAffectedNodeIds,
    affected_modules: affectedModules,
    affected_edge_ids: Array.from(affectedEdgesSet),
    impact_score: impactScore,
    risk_level: riskLevel,
    explanation,
    disclaimer:
      "Note: Risk level and impact score are structural dependency heuristics based on static import reachability, not a deterministic prediction of a runtime failure.",
  };
}

/**
 * Computes Focus Mode neighborhood (selected node + 1-hop incoming dependents + 1-hop outgoing dependencies).
 */
export function getFocusNeighborhood(
  graph: DependencyGraph,
  focusNodeId: string
): { nodeIds: Set<string>; edgeIds: Set<string> } {
  const nodeIds = new Set<string>([focusNodeId]);
  const edgeIds = new Set<string>();

  for (const edge of graph.edges) {
    if (edge.source === focusNodeId || edge.target === focusNodeId) {
      edgeIds.add(edge.id);
      nodeIds.add(edge.source);
      nodeIds.add(edge.target);
    }
  }
  return { nodeIds, edgeIds };
}
