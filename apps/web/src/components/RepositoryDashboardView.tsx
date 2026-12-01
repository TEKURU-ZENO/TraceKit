"use client";

import React from "react";
import {
  FileCode,
  GitBranch,
  Layers,
  Activity,
  Play,
  ShieldAlert,
  ArrowUpRight,
} from "lucide-react";
import { RISK_BADGE_THEMES } from "@tracekit/ui";
import type { RiskLevel } from "@tracekit/graph-engine";
import { usePlatformStore } from "@/store/platform-store";

export function RepositoryDashboardView() {
  const {
    understanding,
    graph,
    topCentralNodes,
    repositories,
    activeAnalysisId,
    loadInitialPlatformData,
    inspectFile,
    selectNode,
    setActiveTab,
    setImpactMode,
  } = usePlatformStore();

  const meta = understanding?.metadata;
  if (!meta) return null;

  const languages = Object.entries(meta.stats?.languages || {});

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight text-[#f4f5f8]">
          Repository overview
        </h1>
        <p className="text-sm text-[#a1a8b8]">
          Structure, entry points, and change risk for this revision.
        </p>
      </div>

      {/* Top KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="p-4 rounded-xl border border-white/[0.08] bg-[#0e1017]">
          <div className="text-xs text-slate-400">Parsed Source Files</div>
          <div className="text-2xl font-bold text-white mt-1">
            {meta.stats.total_files}
          </div>
          <div className="text-[11px] text-emerald-400 mt-1">
            {meta.stats.parse_coverage_pct}% AST Coverage
          </div>
        </div>

        <div className="p-4 rounded-xl border border-white/[0.08] bg-[#0e1017]">
          <div className="text-xs text-slate-400">Lines of Code</div>
          <div className="text-2xl font-bold text-white mt-1">
            {meta.stats.total_lines.toLocaleString()}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            {meta.stats.total_chunks} Indexed Vector Chunks
          </div>
        </div>

        <div className="p-4 rounded-xl border border-white/[0.08] bg-[#0e1017]">
          <div className="text-xs text-slate-400">Domain Modules</div>
          <div className="text-2xl font-bold text-sky-400 mt-1">
            {meta.stats.total_modules}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            {meta.stats.total_subsystems} Macro Subsystems
          </div>
        </div>

        <div className="p-4 rounded-xl border border-white/[0.08] bg-[#0e1017]">
          <div className="text-xs text-slate-400">Dependency Edges</div>
          <div className="text-2xl font-bold text-violet-400 mt-1">
            {meta.stats.total_edges}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            Verified Directed Imports
          </div>
        </div>

        <div className="p-4 rounded-xl border border-white/[0.08] bg-[#0e1017]">
          <div className="text-xs text-slate-400">Entry Points</div>
          <div className="text-2xl font-bold text-emerald-400 mt-1">
            {understanding?.entry_points.length || 1}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            {understanding?.execution_flows.length || 1} Traced Execution Flows
          </div>
        </div>

        <div className="p-4 rounded-xl border border-white/[0.08] bg-[#0e1017]">
          <div className="text-xs text-slate-400">Revision Isolation</div>
          <div className="text-sm font-mono font-bold text-amber-300 mt-2 truncate">
            {meta.commit_sha}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            Branch: {meta.branch}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Language Distribution & Entry Points (5 cols) */}
        <div className="lg:col-span-5 space-y-5">
          <div className="rounded-xl border border-white/[0.08] bg-[#0e1017] p-5 space-y-3">
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <Layers className="w-4 h-4 text-sky-400" />
              Language Distribution
            </h3>
            <div className="space-y-2.5">
              {languages.map(([lang, stats]) => (
                <div key={lang} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-200">{lang}</span>
                    <span className="text-slate-400">
                      {stats.files} files · {stats.lines} LOC ({stats.percentage}
                      %)
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-slate-900 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-sky-500 to-indigo-500 rounded-full"
                      style={{ width: `${Math.max(4, stats.percentage)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-white/[0.08] bg-[#0e1017] p-5 space-y-3">
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <Play className="w-4 h-4 text-emerald-400" />
              Discovered Application Entry Points
            </h3>
            <div className="space-y-2">
              {understanding?.entry_points.map((ep) => (
                <div
                  key={ep.file_path}
                  className="p-3 rounded-lg bg-white/[0.025] border border-white/[0.08] flex items-center justify-between gap-2"
                >
                  <div>
                    <button
                      onClick={() => void inspectFile(ep.file_path)}
                      className="text-xs font-mono font-semibold text-emerald-300 hover:underline"
                    >
                      {ep.file_path}
                    </button>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      {ep.reason}
                    </p>
                  </div>
                  <button
                    onClick={() => {
                      void selectNode(ep.file_path, false);
                      setActiveTab("graph");
                    }}
                    className="px-2.5 py-1 rounded text-[11px] bg-slate-800 text-slate-200 hover:bg-slate-700 shrink-0"
                  >
                    Focus in Graph
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Central Architectural Hotspots & Analyzed Revisions (7 cols) */}
        <div className="lg:col-span-7 space-y-5">
          <div className="rounded-xl border border-white/[0.08] bg-[#0e1017] p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-rose-400" />
                Dependency hotspots
              </h3>
              <span className="text-[11px] text-slate-400">
                Ranked by direct and transitive dependents
              </span>
            </div>

            <div className="space-y-2">
              {topCentralNodes.map((node) => {
                const theme =
                  RISK_BADGE_THEMES[node.risk_level as RiskLevel] ||
                  RISK_BADGE_THEMES.LOW;
                return (
                  <div
                    key={node.id}
                    className="p-3 rounded-lg bg-white/[0.025] border border-white/[0.08] flex flex-wrap items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <FileCode className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                        <button
                          onClick={() => void inspectFile(node.file_path)}
                          className="text-xs font-mono font-semibold text-white hover:text-sky-300 truncate"
                        >
                          {node.file_path}
                        </button>
                        <span
                          className={`text-[10px] px-2 py-0.5 rounded border ${theme.bg} ${theme.text} ${theme.border}`}
                        >
                          {node.risk_level}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400 mt-1">
                        Direct Callers: <strong className="text-slate-200">{node.in_degree}</strong> ·
                        Outgoing Imports: <strong className="text-slate-200">{node.out_degree}</strong> ·
                        Module: <strong className="text-slate-200">{node.module_id}</strong>
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => {
                          void setImpactMode(true);
                          void selectNode(node.id, true);
                          setActiveTab("graph");
                        }}
                        className="px-2.5 py-1.5 rounded text-xs font-medium bg-rose-500/15 text-rose-300 border border-rose-500/30 hover:bg-rose-500/25 flex items-center gap-1"
                      >
                        Analyze Impact
                        <ArrowUpRight className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Isolated Revision History */}
          <div className="rounded-xl border border-white/[0.08] bg-[#0e1017] p-5 space-y-3">
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <GitBranch className="w-4 h-4 text-violet-400" />
              Isolated Repository Revisions (RepositoryKnowledge Store)
            </h3>
            <div className="space-y-2">
              {repositories.map((repo) => {
                const isActive = repo.analysis_id === activeAnalysisId;
                return (
                  <div
                    key={repo.analysis_id}
                    className={`p-3 rounded-lg border flex items-center justify-between gap-2 text-xs ${
                      isActive
                        ? "bg-sky-500/10 border-sky-500/40"
                        : "bg-white/[0.025] border-white/[0.08]"
                    }`}
                  >
                    <div>
                      <div className="font-semibold text-white flex items-center gap-2">
                        {repo.name}
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-800 text-slate-300">
                          {repo.analysis_id}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        {repo.stats?.total_files} files ·{" "}
                        {repo.stats?.total_edges} edges · Source:{" "}
                        {repo.source_type}
                      </div>
                    </div>
                    {isActive ? (
                      <span className="px-2.5 py-1 rounded text-[11px] font-semibold bg-sky-500/20 text-sky-300">
                        Active Revision
                      </span>
                    ) : (
                      <button
                        onClick={() =>
                          void loadInitialPlatformData(repo.analysis_id)
                        }
                        className="px-2.5 py-1 rounded text-[11px] bg-slate-800 text-slate-200 hover:bg-slate-700"
                      >
                        Switch Revision
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
