"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  BookOpen,
  Network,
  LayoutDashboard,
  ShieldCheck,
  GitBranch,
  Play,
  AlertCircle,
  Cpu,
  Home,
  FolderUp,
  Globe,
} from "lucide-react";
import { usePlatformStore, type PlatformTab } from "@/store/platform-store";
import {
  LandingHomeView,
  readBrowserFileListToMap,
} from "@/components/LandingHomeView";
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

  const [githubInput, setGithubInput] = useState(
    "https://github.com/expressjs/express"
  );
  const topFolderInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setActiveTab(initialTab);
    void loadInitialPlatformData();
  }, [initialTab, setActiveTab, loadInitialPlatformData]);

  const handleAnalyzeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!githubInput.trim() || isAnalyzingRepo) return;
    const ok = await analyzeRepository({
      source_type: "github",
      url: githubInput.trim(),
    });
    if (ok && activeTab === "home") {
      setActiveTab("understand");
    }
  };

  const handleTopFolderUpload = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    const { folderName, filesMap } = await readBrowserFileListToMap(files);
    const ok = await analyzeRepository({
      source_type: "upload",
      folder_name: folderName,
      uploaded_files: filesMap,
    });
    e.target.value = "";
    if (ok && activeTab === "home") {
      setActiveTab("understand");
    }
  };

  const requiresRepositoryLoaded =
    activeTab === "understand" ||
    activeTab === "graph" ||
    activeTab === "dashboard";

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

      {/* Workspace navigation */}
      <header className="sticky top-0 z-30 border-b border-white/[0.06] bg-[#050507]/90 px-3 pt-3 pb-2 backdrop-blur-xl sm:px-4">
        <div className="max-w-7xl mx-auto flex flex-col gap-2">
          {/* Primary navigation and repository actions */}
          <div className="mx-auto flex w-full flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/[0.08] bg-[#0b0d14] px-3 py-2.5 shadow-[0_10px_30px_rgba(0,0,0,0.3)] sm:px-4">
            {/* Brand Wordmark */}
            <button
              onClick={() => setActiveTab("home")}
              className="flex items-center gap-3 text-left group"
            >
              <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-emerald-300/20 bg-emerald-400/[0.09] transition-colors duration-200 group-hover:bg-emerald-400/[0.14]">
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
                    Live AST
                  </span>
                </div>
                <p className="text-[11px] text-[#a1a8b8] hidden sm:block">
                  Architectural Codebase Intelligence
                </p>
              </div>
            </button>

            {/* Primary Navigation Pills */}
            <nav
              aria-label="Primary workspace navigation"
              className="flex max-w-full items-center gap-1 overflow-x-auto rounded-xl border border-white/[0.06] bg-white/[0.025] p-1"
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
                    aria-current={isActive ? "page" : undefined}
                    className={`flex min-h-9 shrink-0 items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium transition-colors duration-150 ${
                      isActive
                        ? "bg-emerald-400/[0.12] font-semibold text-emerald-200 ring-1 ring-inset ring-emerald-300/15"
                        : "text-[#a1a8b8] hover:text-[#f4f5f8] hover:bg-white/[0.04]"
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 stroke-[1.5]" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>

          </div>

          {/* Secondary Ingestion Sub-Bar (GitHub URL + Upload Folder on Operator Tabs) */}
          {activeTab !== "home" && (
            <div className="mx-auto flex w-full flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.06] bg-[#090b11] px-3 py-2 text-xs sm:px-4">
              <div className="flex min-w-0 flex-wrap items-center gap-2">
                {repositories.length > 0 ? (
                  <>
                    <GitBranch className="h-3.5 w-3.5 shrink-0 text-emerald-400 stroke-[1.5]" />
                    <span className="text-[#a1a8b8]">Repository</span>
                    <select
                      aria-label="Select repository revision"
                      value={activeAnalysisId}
                      onChange={(e) =>
                        void loadInitialPlatformData(e.target.value)
                      }
                      style={{ fontFamily: "var(--font-jetbrains), monospace" }}
                      className="max-w-full rounded-lg border border-white/[0.1] bg-white/[0.04] px-2.5 py-2 text-[11px] text-[#f4f5f8]"
                    >
                      {repositories.map((r) => (
                        <option
                          key={r.analysis_id}
                          value={r.analysis_id}
                          className="bg-[#0a0b10]"
                        >
                          {r.name} ({r.commit_sha}) — {r.stats?.total_files}{" "}
                          files
                        </option>
                      ))}
                    </select>
                  </>
                ) : (
                  <span className="text-[#a1a8b8] text-[11px]">
                    No repository loaded yet — ingest a GitHub URL or upload a
                    folder:
                  </span>
                )}

                <input
                  ref={topFolderInputRef}
                  type="file"
                  multiple
                  webkitdirectory="true"
                  onChange={handleTopFolderUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={isAnalyzingRepo}
                  onClick={() => topFolderInputRef.current?.click()}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-[11px] font-medium text-emerald-200 transition-colors hover:bg-emerald-500/20"
                >
                  <FolderUp className="w-3 h-3" />
                  Upload Folder
                </button>
              </div>

              <form
                onSubmit={handleAnalyzeSubmit}
                className="flex min-w-0 flex-1 flex-wrap items-center justify-end gap-2"
              >
                <div className="relative min-w-0 flex-1 sm:min-w-[220px]">
                  <Globe className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-emerald-400 stroke-[1.5]" />
                  <input
                    type="text"
                    value={githubInput}
                    onChange={(e) => setGithubInput(e.target.value)}
                    aria-label="GitHub HTTPS Repository URL"
                    placeholder="https://github.com/owner/repo"
                    style={{ fontFamily: "var(--font-jetbrains), monospace" }}
                    className="w-full rounded-lg border border-white/[0.1] bg-white/[0.03] py-2 pl-9 pr-3 text-[11px] text-[#f4f5f8] placeholder:text-[#a1a8b8] focus:border-sky-400 focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isAnalyzingRepo}
                  className="inline-flex min-h-9 items-center gap-1 rounded-lg bg-[#f4f5f8] px-3.5 py-2 text-[11px] font-semibold text-[#050507] transition-colors hover:bg-white disabled:opacity-50"
                >
                  <Play className="w-3 h-3" />
                  {isAnalyzingRepo ? "Analyzing..." : "Ingest GitHub URL"}
                </button>
              </form>
            </div>
          )}
        </div>
      </header>

      {/* Main Content Area */}
      <main
        id="main-content"
        className="relative z-10 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-7 flex-1 space-y-7"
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

        {activeTab === "home" && <LandingHomeView />}
        {activeTab === "benchmarks" && <BenchmarksView />}

        {/* If on an operator tab (Understand, Graph, Telemetry) and no real repo has been ingested yet, show a clean live-ingestion prompt instead of mock data */}
        {requiresRepositoryLoaded && !understanding ? (
          <div className="doppelrand-shell">
            <div className="doppelrand-core p-10 sm:p-14 text-center max-w-2xl mx-auto space-y-5">
              <h2 className="text-2xl font-bold text-[#f4f5f8]">
                Connect a repository to get started
              </h2>
              <p className="text-xs sm:text-sm text-[#a1a8b8] leading-relaxed">
                Tracekit operates strictly on real source code with zero
                preloaded mock data. Paste any public GitHub HTTPS link or
                upload a local project directory from your computer to generate
                the dependency graph, 6-part onboarding dossier, and
                change-impact analyzer.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                <button
                  onClick={() => topFolderInputRef.current?.click()}
                  disabled={isAnalyzingRepo}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-200 text-xs font-semibold transition"
                >
                  <FolderUp className="w-4 h-4" />
                  Upload Local Project Folder
                </button>
                <button
                  onClick={() => setActiveTab("home")}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#f4f5f8] text-[#050507] text-xs font-semibold hover:bg-white transition"
                >
                  Add a GitHub URL
                </button>
              </div>
            </div>
          </div>
        ) : (
          <>
            {activeTab === "understand" && understanding && (
              <UnderstandCodebaseView />
            )}
            {activeTab === "graph" && understanding && <CytoscapeGraphView />}
            {activeTab === "dashboard" && understanding && (
              <RepositoryDashboardView />
            )}
          </>
        )}

        {/* Persistent Grounded AI Assistant Panel (Shown once a repository is loaded) */}
        {understanding && <AiAssistantPanel />}
      </main>

      {/* Minimal Machined Footer */}
      <footer className="relative z-10 border-t border-white/[0.06] py-6 px-4 sm:px-6 lg:px-8 mt-12">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-4 text-xs text-[#a1a8b8]">
          <div>Tracekit · Codebase intelligence</div>
          <div
            style={{ fontFamily: "var(--font-jetbrains), monospace" }}
            className="text-[11px]"
          >
            {activeAnalysisId
              ? `Active Revision: ${activeAnalysisId}`
              : "Ready for Ingestion (Zero Mock Data)"}
          </div>
        </div>
      </footer>

      {/* Slide-over Level-1 File & Source Inspector */}
      <FileInspectorDrawer />
    </div>
  );
}
