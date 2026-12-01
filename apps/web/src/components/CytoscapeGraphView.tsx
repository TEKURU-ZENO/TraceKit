"use client";

import React, { useEffect, useRef, useState } from "react";
import cytoscape, { type Core } from "cytoscape";
import {
  Search,
  Filter,
  Focus,
  Zap,
  RotateCcw,
  FileCode,
  ArrowUpRight,
  AlertTriangle,
  Layers,
} from "lucide-react";
import { getFocusNeighborhood, type RiskLevel } from "@tracekit/graph-engine";
import { RISK_BADGE_THEMES, ROLE_COLOR_MAP } from "@tracekit/ui";
import { usePlatformStore } from "@/store/platform-store";

export function CytoscapeGraphView() {
  const {
    graph,
    selectedNodeId,
    focusMode,
    impactMode,
    impactResult,
    aiHighlightedNodeIds,
    selectNode,
    setFocusMode,
    setImpactMode,
    inspectFile,
  } = usePlatformStore();

  const containerRef = useRef<HTMLDivElement | null>(null);
  const cyRef = useRef<Core | null>(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedModule, setSelectedModule] = useState("all");
  const [selectedLanguage, setSelectedLanguage] = useState("all");
  const [layoutName, setLayoutName] = useState<"breadthfirst" | "cose" | "circle">("breadthfirst");

  const selectedNode =
    graph?.nodes.find((n) => n.id === selectedNodeId) || null;

  const modulesList = graph?.modules.map((m) => m.module_id) || [];
  const languagesList = Array.from(
    new Set(graph?.nodes.map((n) => n.language) || [])
  );

  // Build and update Cytoscape instance
  useEffect(() => {
    if (!containerRef.current || !graph) return;

    const focusSet =
      focusMode && selectedNodeId
        ? getFocusNeighborhood(graph, selectedNodeId)
        : null;

    const directImpactIds = new Set(
      impactMode && impactResult
        ? impactResult.direct_dependents.map((d) => d.node_id)
        : []
    );
    const transitiveImpactIds = new Set(
      impactMode && impactResult
        ? impactResult.transitive_dependents.map((d) => d.node_id)
        : []
    );
    const aiHighlightSet = new Set(aiHighlightedNodeIds);

    const visibleNodes = graph.nodes.filter((n) => {
      if (selectedModule !== "all" && n.module_id !== selectedModule)
        return false;
      if (selectedLanguage !== "all" && n.language !== selectedLanguage)
        return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const hay =
          `${n.file_path} ${n.module_id} ${n.exports.join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (focusSet && !focusSet.nodeIds.has(n.id)) return false;
      return true;
    });

    const visibleIds = new Set(visibleNodes.map((n) => n.id));
    const visibleEdges = graph.edges.filter(
      (e) => visibleIds.has(e.source) && visibleIds.has(e.target)
    );

    const elements: cytoscape.ElementDefinition[] = [
      ...visibleNodes.map((n) => {
        let stateClass = "normal";
        if (n.id === selectedNodeId) stateClass = "selected";
        else if (directImpactIds.has(n.id)) stateClass = "impact-direct";
        else if (transitiveImpactIds.has(n.id))
          stateClass = "impact-transitive";
        else if (aiHighlightSet.has(n.id)) stateClass = "ai-highlight";

        return {
          data: {
            id: n.id,
            label: n.label,
            module_id: n.module_id,
            role: n.role,
            color: ROLE_COLOR_MAP[n.role] || "#38bdf8",
            size: Math.min(54, Math.max(28, 26 + n.in_degree * 5)),
          },
          classes: stateClass,
        };
      }),
      ...visibleEdges.map((e) => {
        const isImpactEdge =
          impactMode &&
          impactResult?.affected_edge_ids.includes(e.id);
        return {
          data: {
            id: e.id,
            source: e.source,
            target: e.target,
          },
          classes: isImpactEdge ? "impact-edge" : "normal-edge",
        };
      }),
    ];

    if (cyRef.current) {
      cyRef.current.destroy();
    }

    const cy = cytoscape({
      container: containerRef.current,
      elements,
      style: [
        {
          selector: "node",
          style: {
            "background-color": "data(color)",
            label: "data(label)",
            color: "#e2e8f0",
            "font-size": "11px",
            "font-weight": 600,
            "text-valign": "bottom",
            "text-halign": "center",
            "text-margin-y": 6,
            "text-background-color": "#060b14",
            "text-background-opacity": 0.85,
            "text-background-padding": "3px",
            width: "data(size)",
            height: "data(size)",
            "border-width": 2,
            "border-color": "#1e293b",
          },
        },
        {
          selector: "node.selected",
          style: {
            "border-width": 4,
            "border-color": "#38bdf8",
            "background-color": "#0284c7",
          },
        },
        {
          selector: "node.impact-direct",
          style: {
            "border-width": 4,
            "border-color": "#f43f5e",
            "background-color": "#e11d48",
          },
        },
        {
          selector: "node.impact-transitive",
          style: {
            "border-width": 3,
            "border-color": "#fb923c",
            "background-color": "#ea580c",
          },
        },
        {
          selector: "node.ai-highlight",
          style: {
            "border-width": 3,
            "border-color": "#34d399",
          },
        },
        {
          selector: "edge",
          style: {
            width: 1.6,
            "line-color": "#334155",
            "target-arrow-color": "#475569",
            "target-arrow-shape": "triangle",
            "curve-style": "bezier",
            "arrow-scale": 0.9,
          },
        },
        {
          selector: "edge.impact-edge",
          style: {
            width: 2.8,
            "line-color": "#f43f5e",
            "target-arrow-color": "#f43f5e",
            "line-style": "solid",
          },
        },
      ],
      layout: {
        name: layoutName,
        directed: true,
        padding: 36,
        spacingFactor: 1.15,
        animate: false,
      },
    });

    cy.on("tap", "node", (evt) => {
      const nodeId = evt.target.id();
      void selectNode(nodeId, true);
    });

    cyRef.current = cy;

    return () => {
      cy.destroy();
      cyRef.current = null;
    };
  }, [
    graph,
    selectedNodeId,
    focusMode,
    impactMode,
    impactResult,
    aiHighlightedNodeIds,
    searchQuery,
    selectedModule,
    selectedLanguage,
    layoutName,
    selectNode,
  ]);

  if (!graph) return null;

  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight text-[#f4f5f8]">
          Architecture graph
        </h1>
        <p className="text-sm text-[#a1a8b8]">
          Explore dependencies and trace the impact of a change.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      {/* Main Interactive Graph Canvas (8 columns) */}
      <div className="lg:col-span-8 flex flex-col rounded-xl border border-white/[0.08] bg-[#0e1017] overflow-hidden">
        {/* Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2 p-3 border-b border-white/[0.08] bg-[#121722]">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="Search files and exports"
                placeholder="Search file or export..."
                className="min-h-9 rounded-lg border border-white/[0.1] bg-[#090b11] py-2 pl-8 pr-3 text-xs text-slate-100 placeholder:text-slate-400 focus:border-sky-400 focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-1.5 text-xs">
              <Filter className="w-3.5 h-3.5 text-slate-400" />
              <select
                aria-label="Filter by module"
                value={selectedModule}
                onChange={(e) => setSelectedModule(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700/80 text-slate-200 text-xs"
              >
                <option value="all">All Modules ({modulesList.length})</option>
                {modulesList.map((m) => (
                  <option key={m} value={m}>
                    Module: {m}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter by language"
                value={selectedLanguage}
                onChange={(e) => setSelectedLanguage(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700/80 text-slate-200 text-xs"
              >
                <option value="all">All Languages</option>
                {languagesList.map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setFocusMode(!focusMode)}
              aria-pressed={focusMode}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition ${
                focusMode
                  ? "bg-sky-500/20 text-sky-300 border-sky-500/50"
                  : "bg-slate-900 text-slate-300 border-slate-700 hover:border-slate-600"
              }`}
            >
              <Focus className="w-3.5 h-3.5" />
              Focus Mode
            </button>

            <button
              onClick={() => void setImpactMode(!impactMode)}
              aria-pressed={impactMode}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition ${
                impactMode
                  ? "bg-rose-500/20 text-rose-300 border-rose-500/50"
                  : "bg-slate-900 text-slate-300 border-slate-700 hover:border-slate-600"
              }`}
            >
              <Zap className="w-3.5 h-3.5" />
              Impact Mode
            </button>

            <select
              aria-label="Graph layout"
              value={layoutName}
              onChange={(e) =>
                setLayoutName(
                  e.target.value as "breadthfirst" | "cose" | "circle"
                )
              }
              className="px-2 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-slate-300 text-xs"
            >
              <option value="breadthfirst">Hierarchical Layout</option>
              <option value="cose">Force-Directed Layout</option>
              <option value="circle">Circular Layout</option>
            </select>

            <button
              onClick={() => {
                setSearchQuery("");
                setSelectedModule("all");
                setSelectedLanguage("all");
                setFocusMode(false);
                void setImpactMode(false);
                cyRef.current?.fit();
              }}
              title="Reset filters & zoom"
              aria-label="Reset graph filters and zoom"
              className="p-1.5 rounded-lg bg-slate-900 border border-slate-700 text-slate-300 hover:text-white"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Graph Canvas */}
        <div className="relative h-[min(68vh,680px)] min-h-[380px] w-full bg-[#080b12]">
          <div ref={containerRef} className="h-full w-full" />

          {/* Legend Overlay */}
          <div className="absolute bottom-3 left-3 right-3 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg border border-white/[0.1] bg-[#080a0f]/95 px-3 py-2 text-[11px] text-slate-200 sm:right-auto">
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block" />
              Entry Point
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-violet-500 inline-block" />
              Service
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-pink-500 inline-block" />
              Repository/DB
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-500 ring-2 ring-rose-400 inline-block" />
              Direct Dependent (1-Hop)
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-orange-500 ring-2 ring-orange-400 inline-block" />
              Transitive Dependent (N-Hop)
            </span>
          </div>
        </div>
      </div>

      {/* Node Intelligence & Change-Impact Inspector (4 columns) */}
      <div className="lg:col-span-4 flex flex-col gap-4">
        {selectedNode ? (
          <div className="rounded-xl border border-white/[0.08] bg-[#0e1017] p-4 flex flex-col gap-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <FileCode className="w-4 h-4 text-sky-400 shrink-0" />
                  <h3 className="text-sm font-semibold text-white break-all">
                    {selectedNode.file_path}
                  </h3>
                </div>
                <p className="text-xs text-slate-400 mt-1">
                  Module: <span className="text-slate-200">{selectedNode.module_id}</span> · Role:{" "}
                  <span className="text-slate-200">{selectedNode.role}</span> ·{" "}
                  {selectedNode.lines_of_code} LOC
                </p>
              </div>
              <span
                className={`px-2 py-0.5 text-[11px] font-medium rounded-md border ${
                  RISK_BADGE_THEMES[selectedNode.risk_level as RiskLevel]?.bg
                } ${
                  RISK_BADGE_THEMES[selectedNode.risk_level as RiskLevel]?.text
                } ${
                  RISK_BADGE_THEMES[selectedNode.risk_level as RiskLevel]
                    ?.border
                }`}
              >
                {selectedNode.risk_level}
              </span>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed bg-slate-900/70 p-2.5 rounded-lg border border-slate-800">
              {selectedNode.summary_short}
            </p>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="p-2.5 rounded-lg bg-slate-900/60 border border-slate-800/80">
                <div className="text-slate-400">Direct Dependents</div>
                <div className="text-lg font-bold text-white mt-0.5">
                  {selectedNode.in_degree}
                </div>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-900/60 border border-slate-800/80">
                <div className="text-slate-400">Outgoing Imports</div>
                <div className="text-lg font-bold text-white mt-0.5">
                  {selectedNode.out_degree}
                </div>
              </div>
            </div>

            {selectedNode.exports.length > 0 && (
              <div>
                <div className="text-[11px] font-medium uppercase tracking-wider text-slate-400 mb-1.5">
                  Exported Symbols
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {selectedNode.exports.map((sym) => (
                    <span
                      key={sym}
                      className="px-2 py-0.5 text-[11px] font-mono rounded bg-sky-500/10 text-sky-300 border border-sky-500/20"
                    >
                      {sym}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="flex items-center gap-2 pt-1">
              <button
                onClick={() => void inspectFile(selectedNode.file_path)}
                className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-sky-500/15 text-sky-300 border border-sky-500/30 hover:bg-sky-500/25 transition"
              >
                <ArrowUpRight className="w-3.5 h-3.5" />
                Inspect Source & Level-1 Summary
              </button>
              <button
                onClick={() => {
                  void setImpactMode(true);
                  void selectNode(selectedNode.id, true);
                }}
                className="px-3 py-2 rounded-lg text-xs font-medium bg-rose-500/15 text-rose-300 border border-rose-500/30 hover:bg-rose-500/25 transition"
              >
                Run Impact
              </button>
            </div>
          </div>
        ) : null}

        {/* Change-Impact Blast Radius Card */}
        {impactResult && (
          <div className="rounded-xl border border-rose-500/30 bg-[#0d1322] p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Zap className="w-4 h-4 text-rose-400" />
                <h4 className="text-xs font-semibold uppercase tracking-wider text-rose-300">
                  Change-Impact Blast Radius
                </h4>
              </div>
              <span className="text-xs font-bold px-2 py-0.5 rounded bg-rose-500/20 text-rose-300 border border-rose-500/40">
                Score: {impactResult.impact_score}/100 ({impactResult.risk_level})
              </span>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              {impactResult.explanation}
            </p>

            <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
              {impactResult.direct_dependents.length > 0 && (
                <div>
                  <div className="text-[11px] font-semibold text-rose-300 mb-1">
                    Direct Dependents (1-Hop Callers:{" "}
                    {impactResult.direct_dependents.length})
                  </div>
                  <div className="space-y-1">
                    {impactResult.direct_dependents.map((d) => (
                      <button
                        key={d.node_id}
                        onClick={() => void selectNode(d.node_id, true)}
                        className="w-full text-left px-2.5 py-1.5 rounded bg-rose-500/10 border border-rose-500/20 hover:border-rose-500/40 text-xs flex items-center justify-between"
                      >
                        <span className="font-mono text-rose-200 truncate">
                          {d.file_path}
                        </span>
                        <span className="text-[10px] text-slate-400 shrink-0 ml-2">
                          {d.module_id}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {impactResult.transitive_dependents.length > 0 && (
                <div>
                  <div className="text-[11px] font-semibold text-amber-300 mb-1 mt-2">
                    Transitive Dependents (N-Hop Upstream:{" "}
                    {impactResult.transitive_dependents.length})
                  </div>
                  <div className="space-y-1">
                    {impactResult.transitive_dependents.map((d) => (
                      <button
                        key={d.node_id}
                        onClick={() => void selectNode(d.node_id, true)}
                        className="w-full text-left px-2.5 py-1.5 rounded bg-amber-500/10 border border-amber-500/20 hover:border-amber-500/40 text-xs flex items-center justify-between"
                      >
                        <span className="font-mono text-amber-200 truncate">
                          {d.file_path}
                        </span>
                        <span className="text-[10px] text-slate-400 shrink-0 ml-2">
                          {d.distance} hops
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {impactResult.affected_modules.length > 0 && (
              <div className="pt-1 border-t border-slate-800/80 flex items-center gap-1.5 flex-wrap">
                <Layers className="w-3.5 h-3.5 text-slate-400" />
                <span className="text-[11px] text-slate-400">
                  Affected Modules:
                </span>
                {impactResult.affected_modules.map((m) => (
                  <span
                    key={m}
                    className="px-2 py-0.5 text-[10px] rounded bg-slate-800 text-slate-200"
                  >
                    {m}
                  </span>
                ))}
              </div>
            )}

            <div className="flex items-start gap-1.5 text-[11px] text-slate-400 bg-slate-900/80 p-2 rounded border border-slate-800">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
              <span>{impactResult.disclaimer}</span>
            </div>
          </div>
        )}
      </div>
      </div>
    </div>
  );
}
