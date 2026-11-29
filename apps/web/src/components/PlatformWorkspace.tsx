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
  Home,
} from "lucide-react";
import { usePlatformStore, type PlatformTab } from "@/store/platform-store";
import { LandingHomeView } from "@/components/LandingHomeView";
import { UnderstandCodebaseView } from "@/components/UnderstandCodebaseView";
import { CytoscapeGraphView } from "@/components/CytoscapeGraphView";
import { RepositoryDashboardView } from "@/components/RepositoryDashboardView";
import { BenchmarksView } from "@/components/BenchmarksView";
import { AiAssistantPanel } from "@/components/AiAssistantPanel";
import { FileInspectorDrawer } from "@/components/FileInspectorDrawer";

export function PlatformWorkspace({
  initialTab = "home",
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
    if (activeTab === "home") {
      setActiveTab("understand");
    }
  };

  return (
    <div className="min-h-[100dvh] flex flex-col bg-[#050507] text-[#f4f5f8] relative">
      {/* Subtle Ambient Mesh Illumination (Fixed GPU-Safe Layer) */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 overflow-hidden z-0"
      >
        <div className="absolute -top-40 left-1/4 w-[520px] h-[520px] rounded-full bg-emerald-500/[0.04] blur-3xl" />
        <div className="absolute top-20 right-1/4 w-[480px] h-[480px] rounded-full bg-sky-500/[0.04] blur-3xl" />
      </div>

      {/* Floating Island Navigation Architecture (Detached from top edge) */}
      <header className="sticky top-4 z-30 px-4">
        <div className="max-w-7xl mx-auto flex flex-col gap-2.5">
          {/* Primary Floating Glass Pill Island */}
          <div className="mx-auto w-full rounded-full bg-[#0b0d14]/85 backdrop-blur-2xl border border-white/[0.08] shadow-[0_20px_50px_rgba(0,0,0,0.75)] px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
            {/* Brand Wordmark */}
            <button
              onClick={() => setActiveTab("home")}
              className="flex items-center gap-3 text-left group"
            >
              <div className="w-9 h-9 rounded-full bg-white/[0.06] border border-white/15 flex items-center justify-center transition-transform duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] group-hover:scale-105">
                <Cpu className="w-4 h-4 text-emerald-400 stroke-[1.5]" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-sm tracking-tight text-[#f4f5f8]">
                    Tracekit
                  </span>
                  <span
                    style={{ fontFamily: "var(--font-jetbrains), monospace" }}
                    className="text-[10px] px-2 py-0.5 rounded-full bg-white/[0.05] text-[#a1a8b8] border border-white/[0.08]"
                  >
                    v1.0
                  </span>
                </div>
                <p className="text-[11px] text-[#a1a8b8] hidden sm:block">
                  Architectural Codebase Intelligence
                </p>
              </div>
            </button>

            {/* Primary Navigation Pills */}
            <nav
              aria-label="Primary Workspace Navigation"
              className="flex flex-wrap items-center gap-1 bg-white/[0.03] p-1 rounded-full border border-white/[0.06]"
            >
              {[
                { id: "home" as const, label: "Overview", icon: Home },
                {
                  id: "understand" as const,
                  label: "Understand Codebase",
                  icon: BookOpen,
                },
                {
                  id: "graph" as const,
                  label: "Architecture Graph",
                  icon: Network,
                },
                {
                  id: "dashboard" as const,
                  label: "Telemetry",
                  icon: LayoutDashboard,
                },
                {
                  id: "benchmarks" as const,
                  label: "Benchmarks",
                  icon: ShieldCheck,
                },
              ].map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => setActiveTab(item.id)}
                    className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium transition-all duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] ${
                      isActive
                        ? "bg-[#f4f5f8] text-[#050507] font-semibold shadow-sm"
                        : "text-[#a1a8b8] hover:text-[#f4f5f8] hover:bg-white/[0.04]"
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 stroke-[1.5]" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>

            {/* Active Revision Selector Pill */}
            <div className="hidden xl:flex items-center gap-2 text-xs">
              <GitBranch className="w-3.5 h-3.5 text-emerald-400 stroke-[1.5]" />
              <select
                aria-label="Active Repository Revision"
                value={activeAnalysisId}
                onChange={(e) => void loadInitialPlatformData(e.target.value)}
                style={{ fontFamily: "var(--font-jetbrains), monospace" }}
                className="px-3 py-1.5 rounded-full bg-white/[0.04] border border-white/[0.08] text-[#f4f5f8] text-xs focus:outline-none focus:border-sky-400"
              >
                {repositories.map((r) => (
                  <option
                    key={r.analysis_id}
                    value={r.analysis_id}
                    className="bg-[#0a0b10] text-[#f4f5f8]"
                  >
                    {r.name} ({r.commit_sha}) · {r.stats?.total_files}f
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Secondary Ingestion Sub-Bar (Visible on Workspace Operator Tabs) */}
          {activeTab !== "home" && (
            <div className="mx-auto w-full max-w-5xl rounded-full bg-[#090b11]/85 backdrop-blur-xl border border-white/[0.06] px-4 py-1.5 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2">
                <span className="text-[#a1a8b8]">Revision Store:</span>
                <select
                  aria-label="Switch Repository Revision"
                  value={activeAnalysisId}
                  onChange={(e) => void loadInitialPlatformData(e.target.value)}
                  style={{ fontFamily: "var(--font-jetbrains), monospace" }}
                  className="px-2.5 py-1 rounded-full bg-white/[0.04] border border-white/[0.08] text-[#f4f5f8] text-[11px]"
                >
                  {repositories.map((r) => (
                    <option
                      key={r.analysis_id}
                      value={r.analysis_id}
                      className="bg-[#0a0b10]"
                    >
                      {r.name} ({r.commit_sha}) — {r.stats?.total_files} files
                    </option>
                  ))}
                </select>
                <button
                  onClick={() => void analyzeRepository({ source_type: "demo" })}
                  className="px-2.5 py-1 rounded-full text-[11px] bg-white/[0.04] hover:bg-white/[0.08] text-[#f4f5f8] border border-white/[0.08] transition"
                >
                  Reset Reference Demo
                </button>
              </div>

              <form
                onSubmit={handleAnalyzeSubmit}
                className="flex flex-wrap items-center gap-2 flex-1 max-w-lg justify-end"
              >
                <select
                  aria-label="Repository Source Type"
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
                  className="px-2.5 py-1 rounded-full bg-white/[0.04] border border-white/[0.08] text-[11px] text-[#f4f5f8]"
                >
                  <option value="local" className="bg-[#0a0b10]">
                    Local Path
                  </option>
                  <option value="github" className="bg-[#0a0b10]">
                    GitHub HTTPS
                  </option>
                </select>

                <div className="relative flex-1 min-w-[180px]">
                  <FolderGit2 className="w-3.5 h-3.5 text-[#a1a8b8] absolute left-2.5 top-1.5 stroke-[1.5]" />
                  <input
                    type="text"
                    value={repoInput}
                    onChange={(e) => setRepoInput(e.target.value)}
                    aria-label="Repository URL or Path"
                    placeholder={
                      sourceType === "github"
                        ? "https://github.com/<owner>/<repo>"
                        : "Local path (e.g. '.')"
                    }
                    style={{ fontFamily: "var(--font-jetbrains), monospace" }}
                    className="w-full pl-8 pr-3 py-1 text-[11px] rounded-full bg-white/[0.03] border border-white/[0.08] text-[#f4f5f8] placeholder:text-[#646d82] focus:outline-none focus:border-sky-400"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isAnalyzingRepo}
                  className="px-3.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 border border-emerald-500/40 disabled:opacity-50 transition flex items-center gap-1"
                >
                  <Play className="w-3 h-3" />
                  {isAnalyzingRepo ? "Analyzing..." : "Ingest"}
                </button>
              </form>
            </div>
          )}
        </div>
      </header>

      {/* Main Content Area (Equal Left/Right Edges) */}
      <main
        id="main-content"
        className="relative z-10 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 flex-1 space-y-8"
      >
        {error && (
          <div
            role="alert"
            className="p-4 rounded-2xl bg-rose-500/15 border border-rose-500/40 text-rose-200 text-xs flex items-center gap-2.5"
          >
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {isLoading && !understanding ? (
          <div className="doppelrand-shell">
            <div className="doppelrand-core p-16 text-center text-[#a1a8b8] text-sm">
              Initializing Codebase Intelligence & Hierarchical Knowledge
              Store...
            </div>
          </div>
        ) : (
          <>
            {activeTab === "home" && <LandingHomeView />}
            {activeTab === "understand" && <UnderstandCodebaseView />}
            {activeTab === "graph" && <CytoscapeGraphView />}
            {activeTab === "dashboard" && <RepositoryDashboardView />}
            {activeTab === "benchmarks" && <BenchmarksView />}

            {/* Persistent Grounded AI Assistant Panel */}
            <AiAssistantPanel />
          </>
        )}
      </main>

      {/* Minimal Machined Footer */}
      <footer className="relative z-10 border-t border-white/[0.06] py-6 px-4 sm:px-6 lg:px-8 mt-12">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-4 text-xs text-[#a1a8b8]">
          <div>
            Tracekit Architectural Codebase Intelligence · Revision-Isolated AST
            & Hybrid GraphRAG Engine
          </div>
          <div
            style={{ fontFamily: "var(--font-jetbrains), monospace" }}
            className="text-[11px]"
          >
            Active Store: {activeAnalysisId}
          </div>
        </div>
      </footer>

      {/* Slide-over Level-1 File & Source Inspector */}
      <FileInspectorDrawer />
    </div>
  );
}
