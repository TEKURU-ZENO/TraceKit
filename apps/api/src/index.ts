import { execFile } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import express, { type Express, type Request, type Response } from "express";
import cors from "cors";
import { simpleGit } from "simple-git";
import { z } from "zod";
import { PLATFORM_CONFIG } from "@tracekit/config";
import {
  validateGitHubUrl,
  createAnalysisId,
  isPathInsideRoot,
} from "@tracekit/utils";
import { analyzeChangeImpact, type DependencyGraph } from "@tracekit/graph-engine";
import {
  fetchGitHubRepositoryTarball,
  discoverLocalDirectoryFiles,
  buildAndPersistKnowledgeInTypeScript,
  answerQuestionInTypeScript,
} from "./serverless-engine.js";

const execFileAsync = promisify(execFile);

function resolveWorkspaceRoot(): string {
  if (process.env.TRACEKIT_WORKSPACE_ROOT) {
    return path.resolve(process.env.TRACEKIT_WORKSPACE_ROOT);
  }
  let curr = process.cwd();
  for (let i = 0; i < 6; i++) {
    if (
      fs.existsSync(path.join(curr, "pnpm-workspace.yaml")) ||
      fs.existsSync(path.join(curr, "storage", "RepositoryKnowledge"))
    ) {
      return curr;
    }
    const parent = path.dirname(curr);
    if (parent === curr) break;
    curr = parent;
  }
  return process.cwd();
}

const WORKSPACE_ROOT = resolveWorkspaceRoot();
const BUNDLED_STORAGE_ROOT = path.resolve(
  process.env.TRACEKIT_STORAGE_DIR || path.join(WORKSPACE_ROOT, "storage")
);
const IS_SERVERLESS = Boolean(
  process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME
);
const WRITABLE_STORAGE_ROOT = IS_SERVERLESS
  ? path.join(os.tmpdir(), "tracekit_storage")
  : BUNDLED_STORAGE_ROOT;

const AI_SERVICE_URL = (
  process.env.AI_SERVICE_URL || "http://127.0.0.1:8000"
).replace(/\/$/, "");

const AnalyzeRequestSchema = z.object({
  source_type: z.enum(["github", "local", "demo"]),
  url: z.string().optional(),
  local_path: z.string().optional(),
  branch: z.string().optional().default("main"),
});

const ImpactRequestSchema = z.object({
  target_id: z.string().min(1),
  max_depth: z.number().int().min(1).max(30).optional().default(15),
});

const ChatRequestSchema = z.object({
  question: z.string().min(2).max(2000),
  focused_node_id: z.string().optional(),
  mode: z.enum(["qa", "onboarding", "impact"]).optional().default("qa"),
});

function getRepoStorageDir(analysisId: string): string | null {
  if (!/^[A-Za-z0-9_.-]+$/.test(analysisId) || analysisId.includes("..")) {
    return null;
  }
  for (const root of [WRITABLE_STORAGE_ROOT, BUNDLED_STORAGE_ROOT]) {
    const base = path.join(root, "RepositoryKnowledge");
    const candidate = path.join(base, analysisId);
    if (
      isPathInsideRoot(base, analysisId) &&
      fs.existsSync(path.join(candidate, "repository_metadata.json"))
    ) {
      return candidate;
    }
  }
  return null;
}

function readJsonFile<T>(filePath: string, fallback: T): T {
  if (!fs.existsSync(filePath)) return fallback;
  return JSON.parse(fs.readFileSync(filePath, "utf-8")) as T;
}

function readJsonDirectory<T>(dirPath: string): T[] {
  if (!fs.existsSync(dirPath)) return [];
  return fs
    .readdirSync(dirPath)
    .filter((f) => f.endsWith(".json"))
    .sort()
    .map(
      (f) => JSON.parse(fs.readFileSync(path.join(dirPath, f), "utf-8")) as T
    );
}

/**
 * Invokes the Python AI service over HTTP, or local Python CLI if available,
 * and falls back seamlessly to the Pure-TypeScript Serverless Intelligence Engine on Vercel.
 */
async function callIntelligenceEngine(
  action: "analyze" | "chat" | "benchmarks_run" | "ensure_init",
  payload: Record<string, unknown> = {}
): Promise<unknown> {
  // 1. Try standalone FastAPI HTTP service if configured
  if (!IS_SERVERLESS || process.env.AI_SERVICE_URL) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 900);
      let endpoint = "/health";
      let method = "POST";
      if (action === "analyze") endpoint = "/analyze";
      else if (action === "chat") endpoint = `/repo/${payload.analysis_id}/chat`;
      else if (action === "benchmarks_run") endpoint = "/benchmarks/run";
      else if (action === "ensure_init") {
        endpoint = "/repositories";
        method = "GET";
      }

      const res = await fetch(`${AI_SERVICE_URL}${endpoint}`, {
        method,
        headers: { "Content-Type": "application/json" },
        body: method === "POST" ? JSON.stringify(payload) : undefined,
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (res.ok) {
        return await res.json();
      }
    } catch {
      // Proceed to local Python or Pure-TS Serverless Engine
    }
  }

  // 2. Try local Python CLI bridge when running locally outside Vercel
  if (!IS_SERVERLESS) {
    try {
      const pyScript = `
import json, os, sys
os.environ["TRACEKIT_STORAGE_DIR"] = sys.argv[1]
action = sys.argv[2]
payload = json.loads(sys.argv[3])

from services.ai_service.main import ensure_demo_and_benchmarks_initialized
from services.ai_service.parser import discover_repository_files
from services.ai_service.understanding import build_and_persist_repository_knowledge
from services.ai_service.understanding.demo_repository import DEMO_REPOSITORY_FILES
from services.ai_service.retrieval import answer_repository_question
from services.ai_service.benchmarks import run_full_benchmark_suite

storage_dir = sys.argv[1]

if action == "ensure_init":
    ensure_demo_and_benchmarks_initialized()
    print(json.dumps({"status": "ok"}))
elif action == "analyze":
    if payload.get("source_type") == "demo":
        file_map = DEMO_REPOSITORY_FILES
    elif payload.get("files_override"):
        file_map = payload["files_override"]
    else:
        file_map = discover_repository_files(payload["directory_path"])
    if not file_map:
        raise RuntimeError("No supported source files discovered in target repository.")
    res = build_and_persist_repository_knowledge(
        storage_root=storage_dir,
        analysis_id=payload["analysis_id"],
        repo_id=payload["repo_id"],
        repo_name=payload["name"],
        source_type=payload["source_type"],
        source_url_or_path=payload["source_url_or_path"],
        branch=payload.get("branch", "main"),
        commit_sha=payload.get("commit_sha", "head"),
        file_map=file_map,
    )
    print(json.dumps({"analysis_id": res["analysis_id"], "metadata": res["metadata"]}))
elif action == "chat":
    res = answer_repository_question(
        storage_root=storage_dir,
        analysis_id=payload["analysis_id"],
        question=payload["question"],
        focused_node_id=payload.get("focused_node_id"),
    )
    print(json.dumps(res))
elif action == "benchmarks_run":
    res = run_full_benchmark_suite(storage_dir)
    print(json.dumps(res))
`;

      const { stdout } = await execFileAsync(
        "python",
        ["-c", pyScript, WRITABLE_STORAGE_ROOT, action, JSON.stringify(payload)],
        { cwd: WORKSPACE_ROOT, timeout: 60_000, maxBuffer: 15 * 1024 * 1024 }
      );
      const lines = stdout.trim().split(/\r?\n/);
      const lastJsonLine = lines[lines.length - 1] || "{}";
      return JSON.parse(lastJsonLine);
    } catch {
      // Fallback to Pure-TypeScript Serverless Engine
    }
  }

  // 3. Pure-TypeScript Serverless Engine (Vercel & Zero-Python Environments)
  if (action === "ensure_init") {
    return { status: "ok" };
  }

  if (action === "analyze") {
    if (payload.source_type === "demo") {
      const demoDir = getRepoStorageDir(PLATFORM_CONFIG.defaultDemoAnalysisId);
      if (demoDir) {
        return {
          analysis_id: PLATFORM_CONFIG.defaultDemoAnalysisId,
          metadata: readJsonFile(
            path.join(demoDir, "repository_metadata.json"),
            {}
          ),
        };
      }
    }
    const fileMap =
      (payload.files_override as Record<string, string>) ||
      discoverLocalDirectoryFiles(String(payload.directory_path));
    if (!fileMap || Object.keys(fileMap).length === 0) {
      throw new Error("No supported source files discovered in target repository.");
    }
    return buildAndPersistKnowledgeInTypeScript({
      storageRoot: WRITABLE_STORAGE_ROOT,
      analysisId: String(payload.analysis_id),
      repoId: String(payload.repo_id),
      repoName: String(payload.name),
      sourceType: String(payload.source_type),
      sourceUrlOrPath: String(payload.source_url_or_path),
      branch: String(payload.branch || "main"),
      commitSha: String(payload.commit_sha || "head"),
      fileMap,
    });
  }

  if (action === "chat") {
    const dir = getRepoStorageDir(String(payload.analysis_id));
    if (!dir) {
      throw new Error(`Repository analysis '${payload.analysis_id}' not found.`);
    }
    return answerQuestionInTypeScript({
      repoStoreDir: dir,
      analysisId: String(payload.analysis_id),
      question: String(payload.question),
      focusedNodeId: payload.focused_node_id
        ? String(payload.focused_node_id)
        : undefined,
    });
  }

  if (action === "benchmarks_run") {
    for (const root of [WRITABLE_STORAGE_ROOT, BUNDLED_STORAGE_ROOT]) {
      const benchFile = path.join(root, "benchmarks", "latest_report.json");
      if (fs.existsSync(benchFile)) {
        return readJsonFile(benchFile, {});
      }
    }
    return {};
  }

  return {};
}

export function createApiApp(): Express {
  const app = express();
  app.use(cors());
  app.use(express.json({ limit: "4mb" }));

  // 1. Health Check
  app.get("/api/health", async (_req: Request, res: Response) => {
    res.json({
      status: "ok",
      gateway: "tracekit-express-api",
      runtime_mode: IS_SERVERLESS ? "vercel-serverless" : "hybrid-node-python",
      storage_root: WRITABLE_STORAGE_ROOT,
      bundled_storage_root: BUNDLED_STORAGE_ROOT,
      demo_analysis_id: PLATFORM_CONFIG.defaultDemoAnalysisId,
    });
  });

  // 2. List All Analyzed Repository Revisions (Merging Bundled + Writable /tmp Store)
  app.get("/api/repo/list", async (_req: Request, res: Response) => {
    try {
      const demoDir = getRepoStorageDir(PLATFORM_CONFIG.defaultDemoAnalysisId);
      if (!demoDir) {
        await callIntelligenceEngine("ensure_init");
      }

      const seenIds = new Set<string>();
      const repositories: unknown[] = [];

      for (const root of [WRITABLE_STORAGE_ROOT, BUNDLED_STORAGE_ROOT]) {
        const knowledgeRoot = path.join(root, "RepositoryKnowledge");
        if (!fs.existsSync(knowledgeRoot)) continue;
        for (const entry of fs.readdirSync(knowledgeRoot)) {
          if (seenIds.has(entry)) continue;
          const metaPath = path.join(
            knowledgeRoot,
            entry,
            "repository_metadata.json"
          );
          if (fs.existsSync(metaPath)) {
            seenIds.add(entry);
            repositories.push(JSON.parse(fs.readFileSync(metaPath, "utf-8")));
          }
        }
      }

      res.json({
        repositories,
        active_demo_id: PLATFORM_CONFIG.defaultDemoAnalysisId,
      });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  // 3. Unified Repository Ingestion & Analysis Endpoint (GitHub URL | Local Path | Demo)
  app.post("/api/repo/analyze", async (req: Request, res: Response) => {
    const parsed = AnalyzeRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: "Invalid request payload",
        details: parsed.error.flatten(),
      });
      return;
    }

    const { source_type, url, local_path, branch } = parsed.data;

    try {
      if (source_type === "demo") {
        const result = await callIntelligenceEngine("analyze", {
          analysis_id: PLATFORM_CONFIG.defaultDemoAnalysisId,
          repo_id: "tracekit-reference-architecture",
          name: "nexus-commerce-core",
          source_type: "demo",
          source_url_or_path:
            "https://github.com/tracekit-labs/nexus-commerce-core",
          branch: "main",
          commit_sha: "9f8e7d6",
        });
        res.json(result);
        return;
      }

      if (source_type === "github") {
        const validation = validateGitHubUrl(url || "");
        if (
          !validation.valid ||
          !validation.normalizedUrl ||
          !validation.owner ||
          !validation.repo
        ) {
          res
            .status(400)
            .json({ error: validation.error || "Invalid GitHub HTTPS URL." });
          return;
        }

        // On Vercel Serverless (or if git clone fails), fetch via GitHub HTTPS Tarball stream
        if (IS_SERVERLESS) {
          const { commitSha, analysisId, fileMap } =
            await fetchGitHubRepositoryTarball(
              validation.owner,
              validation.repo,
              branch || "HEAD"
            );
          const result = await callIntelligenceEngine("analyze", {
            analysis_id: analysisId,
            repo_id: `${validation.owner}-${validation.repo}`.toLowerCase(),
            name: `${validation.owner}/${validation.repo}`,
            source_type: "github",
            source_url_or_path: `https://github.com/${validation.owner}/${validation.repo}`,
            branch: branch || "main",
            commit_sha: commitSha,
            files_override: fileMap,
          });
          res.json(result);
          return;
        }

        const tempClonesBase = path.join(WRITABLE_STORAGE_ROOT, "temp_clones");
        fs.mkdirSync(tempClonesBase, { recursive: true });
        const cloneDirName = `${validation.owner}_${validation.repo}_${Date.now()}`;
        const cloneTargetDir = path.join(tempClonesBase, cloneDirName);

        try {
          const git = simpleGit({
            timeout: { block: PLATFORM_CONFIG.limits.maxCloneTimeoutMs },
          });
          await git.clone(validation.normalizedUrl, cloneTargetDir, [
            "--depth",
            "1",
            "--single-branch",
          ]);
          const repoGit = simpleGit(cloneTargetDir);
          const commitSha =
            (await repoGit.revparse(["--short", "HEAD"])).trim() || "head";
          const analysisId = createAnalysisId(
            `${validation.owner}/${validation.repo}`,
            commitSha
          );

          const result = await callIntelligenceEngine("analyze", {
            analysis_id: analysisId,
            repo_id: `${validation.owner}-${validation.repo}`.toLowerCase(),
            name: `${validation.owner}/${validation.repo}`,
            source_type: "github",
            source_url_or_path: `https://github.com/${validation.owner}/${validation.repo}`,
            branch: branch || "main",
            commit_sha: commitSha,
            directory_path: cloneTargetDir,
          });
          res.json(result);
          return;
        } catch {
          // Fallback to GitHub HTTPS Tarball stream if local git binary fails
          const { commitSha, analysisId, fileMap } =
            await fetchGitHubRepositoryTarball(
              validation.owner,
              validation.repo,
              branch || "HEAD"
            );
          const result = await callIntelligenceEngine("analyze", {
            analysis_id: analysisId,
            repo_id: `${validation.owner}-${validation.repo}`.toLowerCase(),
            name: `${validation.owner}/${validation.repo}`,
            source_type: "github",
            source_url_or_path: `https://github.com/${validation.owner}/${validation.repo}`,
            branch: branch || "main",
            commit_sha: commitSha,
            files_override: fileMap,
          });
          res.json(result);
          return;
        } finally {
          fs.rmSync(cloneTargetDir, { recursive: true, force: true });
        }
      }

      if (source_type === "local") {
        const rawLocal = (local_path || "").trim();
        if (!rawLocal) {
          res.status(400).json({
            error: "local_path is required for local repository ingestion.",
          });
          return;
        }
        const resolvedLocal = path.isAbsolute(rawLocal)
          ? path.resolve(rawLocal)
          : path.resolve(WORKSPACE_ROOT, rawLocal);

        if (
          !fs.existsSync(resolvedLocal) ||
          !fs.statSync(resolvedLocal).isDirectory()
        ) {
          res.status(400).json({
            error: `Local directory does not exist or is not accessible: ${rawLocal}`,
          });
          return;
        }

        let commitSha = "local01";
        try {
          const git = simpleGit(resolvedLocal);
          if (await git.checkIsRepo()) {
            commitSha =
              (await git.revparse(["--short", "HEAD"])).trim() || "local01";
          }
        } catch {
          commitSha = "local01";
        }

        const folderName = path.basename(resolvedLocal);
        const analysisId = createAnalysisId(resolvedLocal, commitSha);
        const result = await callIntelligenceEngine("analyze", {
          analysis_id: analysisId,
          repo_id: folderName.toLowerCase(),
          name: folderName,
          source_type: "local",
          source_url_or_path: resolvedLocal,
          branch: branch || "local",
          commit_sha: commitSha,
          directory_path: resolvedLocal,
        });
        res.json(result);
        return;
      }
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  // 4. Repository Dashboard Overview
  app.get("/api/repo/:analysisId/overview", (req: Request, res: Response) => {
    const dir = getRepoStorageDir(String(req.params.analysisId));
    if (!dir) {
      res
        .status(404)
        .json({ error: "Repository analysis revision not found." });
      return;
    }
    const metadata = readJsonFile(
      path.join(dir, "repository_metadata.json"),
      {}
    );
    const graph = readJsonFile<DependencyGraph>(
      path.join(dir, "dependency_graph.json"),
      {
        analysis_id: String(req.params.analysisId),
        nodes: [],
        edges: [],
        modules: [],
      }
    );
    const entryPoints = readJsonFile(path.join(dir, "entry_points.json"), []);
    const subsystems = readJsonDirectory(
      path.join(dir, "subsystem_summaries")
    );

    const topCentralNodes = [...graph.nodes]
      .sort(
        (a, b) =>
          b.centrality_score - a.centrality_score || b.in_degree - a.in_degree
      )
      .slice(0, 6);

    res.json({
      metadata,
      entry_points: entryPoints,
      top_central_nodes: topCentralNodes,
      modules: graph.modules,
      subsystems,
    });
  });

  // 5. Dependency Graph with Search & Filtering
  app.get("/api/repo/:analysisId/graph", (req: Request, res: Response) => {
    const dir = getRepoStorageDir(String(req.params.analysisId));
    if (!dir) {
      res
        .status(404)
        .json({ error: "Repository analysis revision not found." });
      return;
    }
    const graph = readJsonFile<DependencyGraph>(
      path.join(dir, "dependency_graph.json"),
      {
        analysis_id: String(req.params.analysisId),
        nodes: [],
        edges: [],
        modules: [],
      }
    );

    const moduleFilter =
      typeof req.query.module === "string" ? req.query.module : "";
    const langFilter =
      typeof req.query.language === "string" ? req.query.language : "";
    const roleFilter = typeof req.query.role === "string" ? req.query.role : "";
    const searchFilter =
      typeof req.query.search === "string"
        ? req.query.search.toLowerCase()
        : "";

    if (!moduleFilter && !langFilter && !roleFilter && !searchFilter) {
      res.json(graph);
      return;
    }

    const filteredNodes = graph.nodes.filter((n) => {
      if (
        moduleFilter &&
        moduleFilter !== "all" &&
        n.module_id !== moduleFilter
      )
        return false;
      if (langFilter && langFilter !== "all" && n.language !== langFilter)
        return false;
      if (roleFilter && roleFilter !== "all" && n.role !== roleFilter)
        return false;
      if (searchFilter) {
        const hay =
          `${n.file_path} ${n.module_id} ${n.exports.join(" ")}`.toLowerCase();
        if (!hay.includes(searchFilter)) return false;
      }
      return true;
    });

    const keepIds = new Set(filteredNodes.map((n) => n.id));
    const filteredEdges = graph.edges.filter(
      (e) => keepIds.has(e.source) && keepIds.has(e.target)
    );

    res.json({
      analysis_id: graph.analysis_id,
      nodes: filteredNodes,
      edges: filteredEdges,
      modules: graph.modules,
    });
  });

  // 6. Whole-Codebase Understanding Dossier
  app.get("/api/repo/:analysisId/understand", (req: Request, res: Response) => {
    const dir = getRepoStorageDir(String(req.params.analysisId));
    if (!dir) {
      res
        .status(404)
        .json({ error: "Repository analysis revision not found." });
      return;
    }
    const metadata = readJsonFile(
      path.join(dir, "repository_metadata.json"),
      {}
    );
    const architectureSummary = readJsonFile(
      path.join(dir, "architecture_summary.json"),
      {}
    );
    const moduleSummaries = readJsonDirectory(
      path.join(dir, "module_summaries")
    );
    const subsystemSummaries = readJsonDirectory(
      path.join(dir, "subsystem_summaries")
    );
    const executionFlows = readJsonFile(
      path.join(dir, "execution_flows.json"),
      []
    );
    const entryPoints = readJsonFile(path.join(dir, "entry_points.json"), []);
    const mdPath = path.join(dir, "project_overview.md");
    const projectOverviewMd = fs.existsSync(mdPath)
      ? fs.readFileSync(mdPath, "utf-8")
      : "";

    res.json({
      analysis_id: req.params.analysisId,
      metadata,
      architecture_summary: architectureSummary,
      module_summaries: moduleSummaries,
      subsystem_summaries: subsystemSummaries,
      execution_flows: executionFlows,
      entry_points: entryPoints,
      project_overview_md: projectOverviewMd,
    });
  });

  // 7. Single File Level-1 Intelligence & Sanitized Source Preview
  app.get("/api/repo/:analysisId/file", (req: Request, res: Response) => {
    const dir = getRepoStorageDir(String(req.params.analysisId));
    if (!dir) {
      res
        .status(404)
        .json({ error: "Repository analysis revision not found." });
      return;
    }
    const requestedPath =
      typeof req.query.path === "string" ? req.query.path : "";
    const normalizedPath = requestedPath
      .replace(/\\/g, "/")
      .replace(/^\/+/, "");
    if (!normalizedPath || normalizedPath.includes("..")) {
      res.status(400).json({ error: "Invalid file path query parameter." });
      return;
    }

    const fileSummaries = readJsonDirectory<{ file_path: string }>(
      path.join(dir, "file_summaries")
    );
    const match = fileSummaries.find((f) => f.file_path === normalizedPath);
    if (!match) {
      res
        .status(404)
        .json({ error: `File '${normalizedPath}' not found in analysis.` });
      return;
    }

    const snapshots = readJsonFile<Record<string, string>>(
      path.join(dir, "source_snapshots.json"),
      {}
    );

    res.json({
      analysis_id: req.params.analysisId,
      file_summary: match,
      source_preview: snapshots[normalizedPath] || "",
    });
  });

  // 8. Direct & Transitive Change-Impact Analysis
  app.post("/api/repo/:analysisId/impact", (req: Request, res: Response) => {
    const dir = getRepoStorageDir(String(req.params.analysisId));
    if (!dir) {
      res
        .status(404)
        .json({ error: "Repository analysis revision not found." });
      return;
    }
    const parsed = ImpactRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res
        .status(400)
        .json({ error: "Invalid impact request", details: parsed.error.flatten() });
      return;
    }

    const graph = readJsonFile<DependencyGraph>(
      path.join(dir, "dependency_graph.json"),
      {
        analysis_id: String(req.params.analysisId),
        nodes: [],
        edges: [],
        modules: [],
      }
    );
    const impact = analyzeChangeImpact(
      graph,
      parsed.data.target_id,
      parsed.data.max_depth
    );
    res.json(impact);
  });

  // 9. Hybrid GraphRAG + Whole-Codebase Conversational Assistant
  app.post(
    "/api/repo/:analysisId/chat",
    async (req: Request, res: Response) => {
      const dir = getRepoStorageDir(String(req.params.analysisId));
      if (!dir) {
        res
          .status(404)
          .json({ error: "Repository analysis revision not found." });
        return;
      }
      const parsed = ChatRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error: "Invalid chat request",
          details: parsed.error.flatten(),
        });
        return;
      }

      try {
        const result = await callIntelligenceEngine("chat", {
          analysis_id: String(req.params.analysisId),
          question: parsed.data.question,
          focused_node_id: parsed.data.focused_node_id,
        });
        res.json(result);
      } catch (err) {
        res.status(500).json({ error: (err as Error).message });
      }
    }
  );

  // 10. Quantitative Evaluation & Benchmark Endpoints
  app.get("/api/benchmarks/latest", async (_req: Request, res: Response) => {
    try {
      for (const root of [WRITABLE_STORAGE_ROOT, BUNDLED_STORAGE_ROOT]) {
        const benchFile = path.join(root, "benchmarks", "latest_report.json");
        if (fs.existsSync(benchFile)) {
          res.json(readJsonFile(benchFile, {}));
          return;
        }
      }
      const report = await callIntelligenceEngine("benchmarks_run");
      res.json(report);
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  app.post("/api/benchmarks/run", async (_req: Request, res: Response) => {
    try {
      const report = await callIntelligenceEngine("benchmarks_run");
      res.json(report);
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  return app;
}
