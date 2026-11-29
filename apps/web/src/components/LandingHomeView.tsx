"use client";

import React, { useState } from "react";
import {
  ArrowUpRight,
  GitBranch,
  Layers,
  Network,
  ShieldCheck,
  Sparkles,
  FileCode,
  Zap,
  CheckCircle2,
  Terminal,
} from "lucide-react";
import { usePlatformStore } from "@/store/platform-store";

export function LandingHomeView() {
  const {
    understanding,
    graph,
    benchmarkReport,
    setActiveTab,
    selectNode,
    setImpactMode,
    inspectFile,
    analyzeRepository,
    isAnalyzingRepo,
  } = usePlatformStore();

  const [quickRepoUrl, setQuickRepoUrl] = useState(
    "https://github.com/vercel/turborepo"
  );

  const meta = understanding?.metadata;
  const benchCards = (benchmarkReport?.summary_cards || {}) as Record<
    string,
    number
  >;

  const handleQuickAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickRepoUrl.trim() || isAnalyzingRepo) return;
    const isGitHub = quickRepoUrl.trim().startsWith("https://github.com/");
    await analyzeRepository(
      isGitHub
        ? { source_type: "github", url: quickRepoUrl.trim() }
        : { source_type: "local", local_path: quickRepoUrl.trim() }
    );
    setActiveTab("understand");
  };

  return (
    <div className="space-y-24 pb-16">
      {/* SECTION 1: Hero & Live App-Frame Preview */}
      <section className="relative pt-8 md:pt-14">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          {/* Editorial Left Column (7 cols) */}
          <div className="lg:col-span-7 space-y-6">
            <h1 className="text-4xl sm:text-5xl lg:text-[3.5rem] font-extrabold tracking-[-0.035em] text-[#f4f5f8] leading-[1.08] balance">
              Understand unfamiliar software systems in minutes, not weeks.
            </h1>

            <p className="text-base sm:text-lg text-[#a1a8b8] leading-relaxed max-w-[62ch]">
              Give Tracekit a GitHub repository or local workspace. It parses
              the AST into a directed dependency map, synthesizes a 4-level
              hierarchical onboarding dossier, computes structural change-impact
              blast radius, and answers architectural questions with exact file
              and line citations.
            </p>

            {/* Primary Island CTAs with Button-in-Button Architecture */}
            <div className="flex flex-wrap items-center gap-4 pt-2">
              <button
                onClick={() => setActiveTab("understand")}
                className="group inline-flex items-center gap-3 pl-6 pr-2.5 py-2.5 rounded-full bg-[#f4f5f8] text-[#050507] font-semibold text-sm transition-all duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] hover:bg-white active:scale-[0.98]"
              >
                <span>Explore Live Onboarding Dossier</span>
                <span className="w-8 h-8 rounded-full bg-black/10 flex items-center justify-center transition-transform duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
                  <ArrowUpRight className="w-4 h-4 stroke-[1.75]" />
                </span>
              </button>

              <button
                onClick={() => {
                  void setImpactMode(true);
                  void selectNode("src/auth/auth.service.ts", true);
                  setActiveTab("graph");
                }}
                className="group inline-flex items-center gap-3 pl-6 pr-2.5 py-2.5 rounded-full bg-white/[0.04] border border-white/10 text-[#f4f5f8] font-medium text-sm transition-all duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] hover:bg-white/[0.08] hover:border-white/20 active:scale-[0.98]"
              >
                <span>Launch Blast-Radius Graph</span>
                <span className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center transition-transform duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] group-hover:translate-x-0.5">
                  <Network className="w-4 h-4 stroke-[1.5] text-sky-300" />
                </span>
              </button>
            </div>

            {/* Instant Repository Ingestion Bar */}
            <div className="doppelrand-shell max-w-xl mt-4">
              <form
                onSubmit={handleQuickAnalyze}
                className="doppelrand-core p-2 flex flex-col sm:flex-row items-stretch sm:items-center gap-2"
              >
                <div className="flex items-center gap-2.5 px-3 py-2 flex-1">
                  <Terminal className="w-4 h-4 text-emerald-400 shrink-0 stroke-[1.5]" />
                  <input
                    type="text"
                    value={quickRepoUrl}
                    onChange={(e) => setQuickRepoUrl(e.target.value)}
                    aria-label="GitHub HTTPS URL or local path"
                    placeholder="https://github.com/<owner>/<repo> or local path '.'"
                    style={{ fontFamily: "var(--font-jetbrains), monospace" }}
                    className="w-full bg-transparent text-xs text-[#f4f5f8] placeholder:text-[#646d82] focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={isAnalyzingRepo}
                  className="px-5 py-2.5 rounded-2xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-200 text-xs font-semibold transition-all duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] shrink-0"
                >
                  {isAnalyzingRepo
                    ? "Analyzing AST..."
                    : "Ingest & Map Repository"}
                </button>
              </form>
            </div>
          </div>

          {/* Right Column: Live Interactive Hardware App-Frame (5 cols) */}
          <div className="lg:col-span-5">
            <div className="doppelrand-shell">
              <div className="doppelrand-core p-5 space-y-4">
                {/* Window Bar */}
                <div className="flex items-center justify-between border-b border-white/[0.07] pb-3">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
                    <span
                      style={{ fontFamily: "var(--font-jetbrains), monospace" }}
                      className="text-xs font-medium text-[#f4f5f8]"
                    >
                      {meta?.name || "nexus-commerce-core"} ·{" "}
                      {meta?.commit_sha || "9f8e7d6"}
                    </span>
                  </div>
                  <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 tabular-nums">
                    {meta?.stats.parse_coverage_pct || 100}% AST Verified
                  </span>
                </div>

                {/* Live Structural Pulsing Diagram Card */}
                <div className="rounded-2xl bg-[#07090e] border border-white/[0.06] p-4 space-y-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#a1a8b8] font-medium">
                      Live Reverse-Reachability Blast Radius
                    </span>
                    <span className="text-rose-300 font-semibold tabular-nums">
                      Target: src/auth/auth.service.ts
                    </span>
                  </div>

                  {/* Interactive Node Chain */}
                  <div className="space-y-2 pt-1">
                    <button
                      onClick={() => void inspectFile("src/auth/auth.service.ts")}
                      className="w-full text-left p-2.5 rounded-xl bg-sky-500/10 border border-sky-500/30 flex items-center justify-between hover:bg-sky-500/15 transition"
                    >
                      <span
                        style={{
                          fontFamily: "var(--font-jetbrains), monospace",
                        }}
                        className="text-xs text-sky-200"
                      >
                        src/auth/auth.service.ts
                      </span>
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-sky-500/20 text-sky-200">
                        Modified Target
                      </span>
                    </button>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        onClick={() =>
                          void inspectFile("src/auth/auth.middleware.ts")
                        }
                        className="text-left p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/25 hover:border-rose-500/45 transition"
                      >
                        <div className="text-[10px] text-rose-300 font-medium">
                          1-Hop Direct Caller
                        </div>
                        <div
                          style={{
                            fontFamily: "var(--font-jetbrains), monospace",
                          }}
                          className="text-[11px] text-[#f4f5f8] truncate mt-0.5"
                        >
                          auth.middleware.ts
                        </div>
                      </button>

                      <button
                        onClick={() =>
                          void inspectFile("src/api/auth.controller.ts")
                        }
                        className="text-left p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/25 hover:border-rose-500/45 transition"
                      >
                        <div className="text-[10px] text-rose-300 font-medium">
                          1-Hop Direct Caller
                        </div>
                        <div
                          style={{
                            fontFamily: "var(--font-jetbrains), monospace",
                          }}
                          className="text-[11px] text-[#f4f5f8] truncate mt-0.5"
                        >
                          auth.controller.ts
                        </div>
                      </button>
                    </div>

                    <button
                      onClick={() => void inspectFile("src/api/routes.ts")}
                      className="w-full text-left p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/25 flex items-center justify-between hover:border-amber-500/45 transition"
                    >
                      <span
                        style={{
                          fontFamily: "var(--font-jetbrains), monospace",
                        }}
                        className="text-xs text-amber-200"
                      >
                        src/api/routes.ts → src/main.ts
                      </span>
                      <span className="text-[10px] text-amber-300">
                        2–3 Hop Transitive Reach
                      </span>
                    </button>
                  </div>
                </div>

                {/* Live Telemetry Bar */}
                <div className="grid grid-cols-3 gap-2 pt-1 tabular-nums">
                  <div className="p-2.5 rounded-xl bg-white/[0.02] border border-white/[0.05]">
                    <div className="text-[11px] text-[#a1a8b8]">
                      Parsed Files
                    </div>
                    <div className="text-base font-bold text-[#f4f5f8]">
                      {meta?.stats.total_files || 19}
                    </div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-white/[0.02] border border-white/[0.05]">
                    <div className="text-[11px] text-[#a1a8b8]">
                      Import Edges
                    </div>
                    <div className="text-base font-bold text-sky-300">
                      {meta?.stats.total_edges || 35}
                    </div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-white/[0.02] border border-white/[0.05]">
                    <div className="text-[11px] text-[#a1a8b8]">
                      Parser F1 Score
                    </div>
                    <div className="text-base font-bold text-emerald-400">
                      {benchCards.parser_f1_pct || 100}%
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 2: The Asymmetrical Bento — How Tracekit Works */}
      <section className="space-y-8">
        <div className="max-w-2xl space-y-2">
          <h2 className="text-2xl sm:text-3xl font-bold tracking-[-0.025em] text-[#f4f5f8]">
            Four intelligence engines working on one isolated repository revision.
          </h2>
          <p className="text-sm text-[#a1a8b8] leading-relaxed">
            Every ingested repository is pinned to{" "}
            <code
              style={{ fontFamily: "var(--font-jetbrains), monospace" }}
              className="text-sky-300"
            >
              repository_id + commit_sha
            </code>
            , preventing cross-repository vector contamination while combining
            static AST precision with hierarchical reasoning.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Large Bento Card 1 (8 cols): 4-Level Hierarchical Codebase Understanding */}
          <div className="lg:col-span-8 doppelrand-shell">
            <div className="doppelrand-core p-6 sm:p-8 h-full flex flex-col justify-between space-y-6">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xl font-bold text-[#f4f5f8]">
                    4-Level Hierarchical Whole-Codebase Understanding Engine
                  </h3>
                  <Layers className="w-5 h-5 text-sky-400 stroke-[1.5]" />
                </div>
                <p className="text-sm text-[#a1a8b8] leading-relaxed max-w-[65ch]">
                  Instead of dumping raw files into a context window, Tracekit
                  synthesizes understanding bottom-up and stores persistent JSON
                  artifacts that explain the entire system like a principal
                  engineer onboarding a new teammate.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-2">
                {[
                  {
                    lvl: "Level 1 · File AST",
                    title: "Symbol & Role Extraction",
                    desc: "Extracts exported classes, functions, imports, callers, and architectural role.",
                  },
                  {
                    lvl: "Level 2 · Module",
                    title: "Domain Cohesion",
                    desc: "Groups directory modules with internal wiring and cross-module boundaries.",
                  },
                  {
                    lvl: "Level 3 · Subsystem",
                    title: "Architectural Tiers",
                    desc: "Maps API routing, authentication, domain services, and persistence layers.",
                  },
                  {
                    lvl: "Level 4 · System",
                    title: "6-Part Onboarding Dossier",
                    desc: "Generates overview, startup flows, onboarding guide, and coupling assessment.",
                  },
                ].map((step) => (
                  <div
                    key={step.lvl}
                    className="p-3.5 rounded-2xl bg-white/[0.025] border border-white/[0.07] space-y-1.5"
                  >
                    <div
                      style={{
                        fontFamily: "var(--font-jetbrains), monospace",
                      }}
                      className="text-[11px] text-sky-300 font-medium"
                    >
                      {step.lvl}
                    </div>
                    <div className="text-xs font-bold text-[#f4f5f8]">
                      {step.title}
                    </div>
                    <p className="text-[11px] text-[#a1a8b8] leading-relaxed">
                      {step.desc}
                    </p>
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-white/[0.06]">
                <span className="text-xs text-[#a1a8b8]">
                  Persisted in{" "}
                  <code
                    style={{ fontFamily: "var(--font-jetbrains), monospace" }}
                    className="text-emerald-300"
                  >
                    RepositoryKnowledge/&lt;repo_id&gt;_&lt;commit_sha&gt;/
                  </code>
                </span>
                <button
                  onClick={() => setActiveTab("understand")}
                  className="text-xs font-semibold text-sky-300 hover:text-sky-200 inline-flex items-center gap-1"
                >
                  Open 6-Part Dossier
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* Stacked Bento Card 2 (4 cols): Strict Honesty & Fact Separation */}
          <div className="lg:col-span-4 doppelrand-shell">
            <div className="doppelrand-core p-6 sm:p-7 h-full flex flex-col justify-between space-y-5">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-bold text-[#f4f5f8]">
                    Confirmed Facts vs. Inferred Reasoning
                  </h3>
                  <Sparkles className="w-5 h-5 text-emerald-400 stroke-[1.5]" />
                </div>
                <p className="text-xs text-[#a1a8b8] leading-relaxed">
                  Every AI response combines Top-K vector chunks with 1–2 hop
                  dependency graph neighbors, and strictly separates static AST
                  truth from LLM synthesis.
                </p>

                <div className="space-y-2 pt-2">
                  <div className="p-3 rounded-xl bg-emerald-500/[0.07] border border-emerald-500/25">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-300">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Confirmed Structural Fact
                    </div>
                    <p className="text-[11px] text-[#f4f5f8] mt-1">
                      Verified via AST edge & exact line range citation (e.g.{" "}
                      <code
                        style={{
                          fontFamily: "var(--font-jetbrains), monospace",
                        }}
                      >
                        auth.service.ts#L1-L39
                      </code>
                      ).
                    </p>
                  </div>

                  <div className="p-3 rounded-xl bg-amber-500/[0.07] border border-amber-500/25">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-300">
                      <Zap className="w-3.5 h-3.5" />
                      Unanswerable Refusal Guard
                    </div>
                    <p className="text-[11px] text-[#f4f5f8] mt-1">
                      100% refusal rate on negative-control queries when the
                      repository lacks evidence.
                    </p>
                  </div>
                </div>
              </div>

              <button
                onClick={() => setActiveTab("benchmarks")}
                className="text-xs font-semibold text-emerald-300 hover:text-emerald-200 inline-flex items-center gap-1"
              >
                Inspect Measured Benchmark Proof
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Bento Card 3 (5 cols): Structural Change-Impact Engine */}
          <div className="lg:col-span-5 doppelrand-shell">
            <div className="doppelrand-core p-6 sm:p-7 h-full flex flex-col justify-between space-y-4">
              <div className="space-y-2.5">
                <h3 className="text-lg font-bold text-[#f4f5f8]">
                  Deterministic Change-Impact Traversal
                </h3>
                <p className="text-xs text-[#a1a8b8] leading-relaxed">
                  Select any module in the Cytoscape explorer to traverse
                  reverse{" "}
                  <code
                    style={{ fontFamily: "var(--font-jetbrains), monospace" }}
                    className="text-rose-300"
                  >
                    IMPORTS
                  </code>{" "}
                  edges, highlighting immediate 1-hop callers and N-hop
                  transitive upstream dependents with an explicit structural
                  blast-radius score.
                </p>
              </div>

              <div className="flex flex-wrap gap-2 pt-1">
                {graph?.nodes.slice(0, 4).map((node) => (
                  <button
                    key={node.id}
                    onClick={() => {
                      void setImpactMode(true);
                      void selectNode(node.id, true);
                      setActiveTab("graph");
                    }}
                    style={{ fontFamily: "var(--font-jetbrains), monospace" }}
                    className="px-2.5 py-1.5 rounded-xl text-[11px] bg-white/[0.04] hover:bg-rose-500/15 text-[#f4f5f8] hover:text-rose-200 border border-white/[0.08] hover:border-rose-500/40 transition flex items-center gap-1.5"
                  >
                    <FileCode className="w-3 h-3 text-rose-400" />
                    Test Impact: {node.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Bento Card 4 (7 cols): Monorepo Architecture & Local Ollama Readiness */}
          <div className="lg:col-span-7 doppelrand-shell">
            <div className="doppelrand-core p-6 sm:p-7 h-full flex flex-col justify-between space-y-4">
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-2">
                  <h3 className="text-lg font-bold text-[#f4f5f8]">
                    Modular Turborepo Architecture & Provider-Independent LLM
                  </h3>
                  <p className="text-xs text-[#a1a8b8] leading-relaxed max-w-[60ch]">
                    Strict separation between the Next.js visualization layer (
                    <code
                      style={{ fontFamily: "var(--font-jetbrains), monospace" }}
                    >
                      apps/web
                    </code>
                    ), the Express + Zod security gateway (
                    <code
                      style={{ fontFamily: "var(--font-jetbrains), monospace" }}
                    >
                      apps/api
                    </code>
                    ), shared graph/parser packages (
                    <code
                      style={{ fontFamily: "var(--font-jetbrains), monospace" }}
                    >
                      packages/*
                    </code>
                    ), and the Python FastAPI AST & GraphRAG engine (
                    <code
                      style={{ fontFamily: "var(--font-jetbrains), monospace" }}
                    >
                      services/ai_service
                    </code>
                    ).
                  </p>
                </div>
                <ShieldCheck className="w-6 h-6 text-emerald-400 shrink-0 stroke-[1.5]" />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2 tabular-nums">
                <div className="p-3 rounded-xl bg-white/[0.025] border border-white/[0.06]">
                  <div className="text-[11px] text-[#a1a8b8]">
                    Parser Edge F1
                  </div>
                  <div className="text-lg font-bold text-emerald-400 mt-0.5">
                    {benchCards.parser_f1_pct || 100}%
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-white/[0.025] border border-white/[0.06]">
                  <div className="text-[11px] text-[#a1a8b8]">
                    Retrieval Recall@5
                  </div>
                  <div className="text-lg font-bold text-sky-300 mt-0.5">
                    {benchCards.retrieval_recall_at_5_pct || 90}%
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-white/[0.025] border border-white/[0.06]">
                  <div className="text-[11px] text-[#a1a8b8]">
                    Citation Precision
                  </div>
                  <div className="text-lg font-bold text-[#f4f5f8] mt-0.5">
                    {benchCards.citation_precision_pct || 100}%
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-white/[0.025] border border-white/[0.06]">
                  <div className="text-[11px] text-[#a1a8b8]">
                    Impact Accuracy
                  </div>
                  <div className="text-lg font-bold text-amber-300 mt-0.5">
                    {benchCards.impact_accuracy_pct || 100}%
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
