"use client";

import React, { useEffect, useState } from "react";
import {
  BookOpen,
  Network,
  LayoutDashboard,
  ShieldCheck,
  GitBranch,
  FolderGit2,
  Play,
  AlertCircle,
  Cpu,
} from "lucide-react";
import { usePlatformStore, type PlatformTab } from "@/store/platform-store";
import { UnderstandCodebaseView } from "@/components/UnderstandCodebaseView";
import { CytoscapeGraphView } from "@/components/CytoscapeGraphView";
import { RepositoryDashboardView } from "@/components/RepositoryDashboardView";
import { BenchmarksView } from "@/components/BenchmarksView";
import { AiAssistantPanel } from "@/components/AiAssistantPanel";
import { FileInspectorDrawer } from "@/components/FileInspectorDrawer";

export function PlatformWorkspace({
  initialTab = "understand",
}: {
  initialTab?: PlatformTab;
}) {
  const {
    activeTab,
    setActiveTab,
    activeAnalysisId,
    repositories,
    understanding,
    isLoading,
    isAnalyzingRepo,
    error,
    loadInitialPlatformData,
    analyzeRepository,
  } = usePlatformStore();

  const [sourceType, setSourceType] = useState<"github" | "local">("local");
  const [repoInput, setRepoInput] = useState(".");

  useEffect(() => {
    setActiveTab(initialTab);
    void loadInitialPlatformData();
  }, [initialTab, setActiveTab, loadInitialPlatformData]);

  const handleAnalyzeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!repoInput.trim() || isAnalyzingRepo) return;
    if (sourceType === "github") {
      await analyzeRepository({
        source_type: "github",
        url: repoInput.trim(),
      });
    } else {
      await analyzeRepository({
        source_type: "local",
        local_path: repoInput.trim(),
      });
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#060b14] text-slate-100">
      {/* Top Product Navigation Bar */}
      <header className="border-b border-slate-800/90 bg-[#09111f]/95 backdrop-blur sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          {/* Brand */}
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-sky-500 to-indigo-600 flex items-center justify-center shadow-lg shadow-sky-500/20">
              <Cpu className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-base tracking-tight text-white">
                  Tracekit
                </span>
                <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-sky-500/15 text-sky-300 border border-sky-500/30">
                  Codebase Intelligence Platform
                </span>
              </div>
              <p className="text-[11px] text-slate-400">
                Understand software · Explore architecture · Reason about change
              </p>
            </div>
          </div>

          {/* Primary Module Switcher Tabs */}
          <nav className="flex items-center gap-1.5 bg-slate-900/90 p-1 rounded-xl border border-slate-800">
            <button
              onClick={() => setActiveTab("understand")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition ${
                activeTab === "understand"
                  ? "bg-sky-500 text-slate-950 font-semibold"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              Understand Codebase
            </button>

            <button
              onClick={() => setActiveTab("graph")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition ${
                activeTab === "graph"
                  ? "bg-sky-500 text-slate-950 font-semibold"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              <Network className="w-3.5 h-3.5" />
              Graph & Impact Explorer
            </button>

            <button
              onClick={() => setActiveTab("dashboard")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition ${
                activeTab === "dashboard"
                  ? "bg-sky-500 text-slate-950 font-semibold"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              <LayoutDashboard className="w-3.5 h-3.5" />
              Repo Dashboard
            </button>

            <button
              onClick={() => setActiveTab("benchmarks")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition ${
                activeTab === "benchmarks"
                  ? "bg-emerald-500 text-slate-950 font-semibold"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              Benchmarks & Eval
            </button>
          </nav>
        </div>

        {/* Repository Ingestion & Revision Isolation Bar */}
        <div className="border-t border-slate-800/70 bg-[#070e1b]">
          <div className="max-w-7xl mx-auto px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
            {/* Active Revision Selector */}
            <div className="flex items-center gap-2 text-xs">
              <GitBranch className="w-3.5 h-3.5 text-sky-400" />
              <span className="text-slate-400">Active Revision:</span>
              <select
                value={activeAnalysisId}
                onChange={(e) =>
                  void loadInitialPlatformData(e.target.value)
                }
                className="px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-700 text-slate-100 font-mono text-xs"
              >
                {repositories.map((r) => (
                  <option key={r.analysis_id} value={r.analysis_id}>
                    {r.name} ({r.commit_sha}) — {r.stats?.total_files} files
                  </option>
                ))}
              </select>

              <button
                onClick={() =>
                  void analyzeRepository({ source_type: "demo" })
                }
                className="px-2.5 py-1 rounded-lg text-[11px] bg-violet-500/15 text-violet-300 border border-violet-500/30 hover:bg-violet-500/25"
              >
                Load Reference Demo Repo
              </button>
            </div>

            {/* Connect GitHub or Local Repository Form */}
            <form
              onSubmit={handleAnalyzeSubmit}
              className="flex flex-wrap items-center gap-2 flex-1 max-w-xl justify-end"
            >
              <select
                value={sourceType}
                onChange={(e) => {
                  const next = e.target.value as "github" | "local";
                  setSourceType(next);
                  setRepoInput(
                    next === "github"
                      ? "https://github.com/vercel/turborepo"
                      : "."
                  );
                }}
                className="px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-200"
              >
                <option value="local">Local Repository Path</option>
                <option value="github">Public GitHub HTTPS URL</option>
              </select>

              <div className="relative flex-1 min-w-[210px]">
                <FolderGit2 className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
                <input
                  type="text"
                  value={repoInput}
                  onChange={(e) => setRepoInput(e.target.value)}
                  placeholder={
                    sourceType === "github"
                      ? "https://github.com/<owner>/<repo>"
                      : "Local path (e.g. '.' to analyze Tracekit itself)"
                  }
                  className="w-full pl-8 pr-3 py-1 text-xs rounded-lg bg-slate-900 border border-slate-700 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-500"
                />
              </div>

              <button
                type="submit"
                disabled={isAnalyzingRepo}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-sky-500 text-slate-950 hover:bg-sky-400 disabled:opacity-50 transition flex items-center gap-1"
              >
                <Play className="w-3 h-3" />
                {isAnalyzingRepo ? "Analyzing AST & Index..." : "Analyze Repo"}
              </button>
            </form>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="max-w-7xl w-full mx-auto px-4 py-6 flex-1 space-y-6">
        {error && (
          <div className="p-3.5 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-200 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {isLoading && !understanding ? (
          <div className="p-12 rounded-xl border border-slate-800 bg-[#0a1220] text-center text-slate-400 text-sm">
            Initializing Codebase Intelligence & Hierarchical Knowledge Store...
          </div>
        ) : (
          <>
            {activeTab === "understand" && <UnderstandCodebaseView />}
            {activeTab === "graph" && <CytoscapeGraphView />}
            {activeTab === "dashboard" && <RepositoryDashboardView />}
            {activeTab === "benchmarks" && <BenchmarksView />}

            {/* Persistent Grounded AI Assistant Panel */}
            <AiAssistantPanel />
          </>
        )}
      </main>

      {/* Slide-over Level-1 File & Source Inspector */}
      <FileInspectorDrawer />
    </div>
  );
}
