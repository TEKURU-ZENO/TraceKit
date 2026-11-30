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

      {/* Floating Island Navigation Architecture */}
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

            {/* Active Revision Selector Pill (Only when user has ingested 1+ real repos) */}
            {repositories.length > 0 && (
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
            )}
          </div>

          {/* Secondary Ingestion Sub-Bar (GitHub URL + Upload Folder on Operator Tabs) */}
          {activeTab !== "home" && (
            <div className="mx-auto w-full max-w-5xl rounded-full bg-[#090b11]/85 backdrop-blur-xl border border-white/[0.06] px-4 py-1.5 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2">
                {repositories.length > 0 ? (
                  <>
                    <span className="text-[#a1a8b8]">Ingested Repo:</span>
                    <select
                      aria-label="Switch Repository Revision"
                      value={activeAnalysisId}
                      onChange={(e) =>
                        void loadInitialPlatformData(e.target.value)
                      }
                      style={{ fontFamily: "var(--font-jetbrains), monospace" }}
                      className="px-2.5 py-1 rounded-full bg-white/[0.04] border border-white/[0.08] text-[#f4f5f8] text-[11px]"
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
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-medium bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-200 border border-emerald-500/35 transition"
                >
                  <FolderUp className="w-3 h-3" />
                  Upload Folder
                </button>
              </div>

              <form
                onSubmit={handleAnalyzeSubmit}
                className="flex flex-wrap items-center gap-2 flex-1 max-w-md justify-end"
              >
                <div className="relative flex-1 min-w-[200px]">
                  <Globe className="w-3.5 h-3.5 text-emerald-400 absolute left-2.5 top-1.5 stroke-[1.5]" />
                  <input
                    type="text"
                    value={githubInput}
                    onChange={(e) => setGithubInput(e.target.value)}
                    aria-label="GitHub HTTPS Repository URL"
                    placeholder="https://github.com/owner/repo"
                    style={{ fontFamily: "var(--font-jetbrains), monospace" }}
                    className="w-full pl-8 pr-3 py-1 text-[11px] rounded-full bg-white/[0.03] border border-white/[0.08] text-[#f4f5f8] placeholder:text-[#646d82] focus:outline-none focus:border-sky-400"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isAnalyzingRepo}
                  className="px-3.5 py-1 rounded-full text-[11px] font-semibold bg-[#f4f5f8] hover:bg-white text-[#050507] disabled:opacity-50 transition flex items-center gap-1"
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

        {activeTab === "home" && <LandingHomeView />}
        {activeTab === "benchmarks" && <BenchmarksView />}

        {/* If on an operator tab (Understand, Graph, Telemetry) and no real repo has been ingested yet, show a clean live-ingestion prompt instead of mock data */}
        {requiresRepositoryLoaded && !understanding ? (
          <div className="doppelrand-shell">
            <div className="doppelrand-core p-10 sm:p-14 text-center max-w-2xl mx-auto space-y-5">
              <h2 className="text-2xl font-bold text-[#f4f5f8]">
                Connect a GitHub Repository or Upload a Project Folder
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
                  Choose or Paste GitHub URL →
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
          <div>
            Tracekit Architectural Codebase Intelligence · Live GitHub Tarball &
            Local Folder AST Engine
          </div>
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
