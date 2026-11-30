import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import express, { type Express, type Request, type Response } from "express";
import cors from "cors";
import { z } from "zod";
import { PLATFORM_CONFIG } from "@tracekit/config";
import {
  validateGitHubUrl,
  createAnalysisId,
  isPathInsideRoot,
} from "@tracekit/utils";
import {
  analyzeChangeImpact,
  type DependencyGraph,
} from "@tracekit/graph-engine";
import {
  fetchGitHubRepositoryTarball,
  discoverLocalDirectoryFiles,
  sanitizeUploadedFileMap,
  buildAndPersistKnowledgeInTypeScript,
  answerQuestionInTypeScript,
  getCachedAnalysisBundle,
  listCachedAnalysisMetadata,
  type CodeChunkRecord,
} from "./serverless-engine.js";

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

const AnalyzeRequestSchema = z.object({
  source_type: z.enum(["github", "upload", "local", "demo"]),
  url: z.string().optional(),
  local_path: z.string().optional(),
  branch: z.string().optional().default("main"),
  folder_name: z.string().optional(),
  uploaded_files: z.record(z.string(), z.string()).optional(),
});

const ImpactRequestSchema = z.object({
  target_id: z.string().min(1),
  max_depth: z.number().int().min(1).max(30).optional().default(15),
  inline_graph: z.any().optional(),
});

const ChatRequestSchema = z.object({
  question: z.string().min(2).max(2000),
  focused_node_id: z.string().optional(),
  mode: z.enum(["qa", "onboarding", "impact"]).optional().default("qa"),
  inline_graph: z.any().optional(),
  inline_chunks: z.any().optional(),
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

export function createApiApp(): Express {
  const app = express();
  app.use(cors());
  // Allow up to 15MB payload for direct browser folder uploads
  app.use(express.json({ limit: "15mb" }));

  // 1. Health Check
  app.get("/api/health", (_req: Request, res: Response) => {
    res.json({
      status: "ok",
      gateway: "tracekit-express-api",
      runtime_mode: IS_SERVERLESS
        ? "vercel-serverless-stateless"
        : "local-node",
      storage_root: WRITABLE_STORAGE_ROOT,
    });
  });

  // 2. List All Analyzed Repository Revisions (Strict Real Repos Only — No Synthetic Demo)
  app.get("/api/repo/list", (_req: Request, res: Response) => {
    try {
      const seenIds = new Set<string>();
      const repositories: Array<Record<string, any>> = [];

      // 1. In-memory cached real repositories
      for (const meta of listCachedAnalysisMetadata()) {
        if (meta.source_type === "demo") continue;
        seenIds.add(meta.analysis_id);
        repositories.push(meta);
      }

      // 2. Disk-stored real repositories (excluding synthetic demo)
      for (const root of [WRITABLE_STORAGE_ROOT, BUNDLED_STORAGE_ROOT]) {
        const knowledgeRoot = path.join(root, "RepositoryKnowledge");
        if (!fs.existsSync(knowledgeRoot)) continue;
        for (const entry of fs.readdirSync(knowledgeRoot)) {
          if (
            seenIds.has(entry) ||
            entry === PLATFORM_CONFIG.defaultDemoAnalysisId
          ) {
            continue;
          }
          const metaPath = path.join(
            knowledgeRoot,
            entry,
            "repository_metadata.json"
          );
          if (fs.existsSync(metaPath)) {
            const meta = JSON.parse(fs.readFileSync(metaPath, "utf-8"));
            if (meta.source_type === "demo") continue;
            seenIds.add(entry);
            repositories.push(meta);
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

  // 3. Unified Repository Ingestion & Analysis Endpoint (GitHub URL | Uploaded Folder | Local Path)
  app.post("/api/repo/analyze", async (req: Request, res: Response) => {
    const parsed = AnalyzeRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: "Invalid request payload",
        details: parsed.error.flatten(),
      });
      return;
    }

    const {
      source_type,
      url,
      local_path,
      branch,
      folder_name,
      uploaded_files,
    } = parsed.data;

    try {
      // A. Direct Browser Folder Upload (Works on Vercel & everywhere with zero server disk needed)
      if (source_type === "upload") {
        if (!uploaded_files || Object.keys(uploaded_files).length === 0) {
          res.status(400).json({
            error: "No files received in folder upload.",
          });
          return;
        }
        const sanitizedFiles = sanitizeUploadedFileMap(uploaded_files);
        if (Object.keys(sanitizedFiles).length === 0) {
          res.status(400).json({
            error:
              "No supported source files (.ts, .tsx, .js, .jsx, .py, .json, .md) found in uploaded folder.",
          });
          return;
        }
        const cleanName =
          (folder_name || "uploaded-project").trim() || "uploaded-project";
        const shortHash = createAnalysisId(
          cleanName + Object.keys(sanitizedFiles).join(","),
          "upload1"
        );

        const bundle = buildAndPersistKnowledgeInTypeScript({
          storageRoot: WRITABLE_STORAGE_ROOT,
          analysisId: shortHash,
          repoId: cleanName.toLowerCase().replace(/[^a-z0-9_-]/g, "-"),
          repoName: cleanName,
          sourceType: "upload",
          sourceUrlOrPath: `Uploaded folder: ${cleanName}`,
          branch: "uploaded",
          commitSha: shortHash.split("_")[1] || "upload1",
          fileMap: sanitizedFiles,
        });

        res.json({
          analysis_id: bundle.analysis_id,
          metadata: bundle.metadata,
          bundle,
        });
        return;
      }

      // B. Public GitHub HTTPS Repository URL (Uses pure-Node HTTPS Tarball stream — works on Vercel)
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

        const { commitSha, analysisId, fileMap } =
          await fetchGitHubRepositoryTarball(
            validation.owner,
            validation.repo,
            branch || "HEAD"
          );

        if (Object.keys(fileMap).length === 0) {
          res.status(400).json({
            error:
              "No supported source files (.ts, .tsx, .js, .jsx, .py, .json, .md) discovered in GitHub repository.",
          });
          return;
        }

        const bundle = buildAndPersistKnowledgeInTypeScript({
          storageRoot: WRITABLE_STORAGE_ROOT,
          analysisId,
          repoId: `${validation.owner}-${validation.repo}`.toLowerCase(),
          repoName: `${validation.owner}/${validation.repo}`,
          sourceType: "github",
          sourceUrlOrPath: `https://github.com/${validation.owner}/${validation.repo}`,
          branch: branch || "main",
          commitSha,
          fileMap,
        });

        res.json({
          analysis_id: bundle.analysis_id,
          metadata: bundle.metadata,
          bundle,
        });
        return;
      }

      // C. Local Filesystem Path (For local CLI/dev usage)
      if (source_type === "local") {
        if (IS_SERVERLESS) {
          res.status(400).json({
            error:
              "On Vercel cloud deployments, local server paths are disabled. Use 'Upload Local Folder' to upload a folder directly from your computer, or paste a GitHub HTTPS URL.",
          });
          return;
        }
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

        const fileMap = discoverLocalDirectoryFiles(resolvedLocal);
        if (Object.keys(fileMap).length === 0) {
          res.status(400).json({
            error: "No supported source files discovered in local directory.",
          });
          return;
        }
        const folderName = path.basename(resolvedLocal);
        const analysisId = createAnalysisId(resolvedLocal, "local01");
        const bundle = buildAndPersistKnowledgeInTypeScript({
          storageRoot: WRITABLE_STORAGE_ROOT,
          analysisId,
          repoId: folderName.toLowerCase(),
          repoName: folderName,
          sourceType: "local",
          sourceUrlOrPath: resolvedLocal,
          branch: "local",
          commitSha: "local01",
          fileMap,
        });

        res.json({
          analysis_id: bundle.analysis_id,
          metadata: bundle.metadata,
          bundle,
        });
        return;
      }

      // D. Legacy Demo Endpoint (For automated API test backwards-compatibility)
      if (source_type === "demo") {
        const demoDir = getRepoStorageDir(
          PLATFORM_CONFIG.defaultDemoAnalysisId
        );
        if (demoDir) {
          res.json({
            analysis_id: PLATFORM_CONFIG.defaultDemoAnalysisId,
            metadata: readJsonFile(
              path.join(demoDir, "repository_metadata.json"),
              {}
            ),
          });
          return;
        }
      }
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  // 4. Repository Dashboard Overview
  app.get("/api/repo/:analysisId/overview", (req: Request, res: Response) => {
    const analysisId = String(req.params.analysisId);
    const cached = getCachedAnalysisBundle(analysisId);
    if (cached) {
      res.json({
        metadata: cached.metadata,
        entry_points: cached.entry_points,
        top_central_nodes: cached.top_central_nodes,
        modules: cached.graph.modules,
        subsystems: cached.subsystem_summaries,
      });
      return;
    }

    const dir = getRepoStorageDir(analysisId);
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
        analysis_id: analysisId,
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
    const analysisId = String(req.params.analysisId);
    const cached = getCachedAnalysisBundle(analysisId);
    const dir = getRepoStorageDir(analysisId);
    if (!cached && !dir) {
      res
        .status(404)
        .json({ error: "Repository analysis revision not found." });
      return;
    }
    const graph: DependencyGraph = cached
      ? cached.graph
      : readJsonFile<DependencyGraph>(
          path.join(dir!, "dependency_graph.json"),
          {
            analysis_id: analysisId,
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
    const analysisId = String(req.params.analysisId);
    const cached = getCachedAnalysisBundle(analysisId);
    if (cached) {
      res.json({
        analysis_id: analysisId,
        metadata: cached.metadata,
        architecture_summary: cached.architecture_summary,
        module_summaries: cached.module_summaries,
        subsystem_summaries: cached.subsystem_summaries,
        execution_flows: cached.execution_flows,
        entry_points: cached.entry_points,
        project_overview_md: cached.project_overview_md,
      });
      return;
    }

    const dir = getRepoStorageDir(analysisId);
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
      analysis_id: analysisId,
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
    const analysisId = String(req.params.analysisId);
    const requestedPath =
      typeof req.query.path === "string" ? req.query.path : "";
    const normalizedPath = requestedPath
      .replace(/\\/g, "/")
      .replace(/^\/+/, "");
    if (!normalizedPath || normalizedPath.includes("..")) {
      res.status(400).json({ error: "Invalid file path query parameter." });
      return;
    }

    const cached = getCachedAnalysisBundle(analysisId);
    if (cached) {
      const match = cached.file_summaries.find(
        (f) => f.file_path === normalizedPath
      );
      if (!match) {
        res
          .status(404)
          .json({ error: `File '${normalizedPath}' not found in analysis.` });
        return;
      }
      res.json({
        analysis_id: analysisId,
        file_summary: match,
        source_preview: cached.source_snapshots[normalizedPath] || "",
      });
      return;
    }

    const dir = getRepoStorageDir(analysisId);
    if (!dir) {
      res
        .status(404)
        .json({ error: "Repository analysis revision not found." });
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
      analysis_id: analysisId,
      file_summary: match,
      source_preview: snapshots[normalizedPath] || "",
    });
  });

  // 8. Direct & Transitive Change-Impact Analysis (Supports Stateless Inline Graph or Stored Graph)
  app.post("/api/repo/:analysisId/impact", (req: Request, res: Response) => {
    const analysisId = String(req.params.analysisId);
    const parsed = ImpactRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: "Invalid impact request",
        details: parsed.error.flatten(),
      });
      return;
    }

    const cached = getCachedAnalysisBundle(analysisId);
    const dir = getRepoStorageDir(analysisId);
    const inlineGraph = parsed.data.inline_graph as DependencyGraph | undefined;

    if (!inlineGraph && !cached && !dir) {
      res
        .status(404)
        .json({ error: "Repository analysis revision not found." });
      return;
    }

    const graph: DependencyGraph =
      inlineGraph ||
      cached?.graph ||
      readJsonFile<DependencyGraph>(
        path.join(dir!, "dependency_graph.json"),
        {
          analysis_id: analysisId,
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

  // 9. Hybrid GraphRAG + Whole-Codebase Conversational Assistant (Supports Stateless Inline Context)
  app.post(
    "/api/repo/:analysisId/chat",
    async (req: Request, res: Response) => {
      const analysisId = String(req.params.analysisId);
      const parsed = ChatRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error: "Invalid chat request",
          details: parsed.error.flatten(),
        });
        return;
      }

      const cached = getCachedAnalysisBundle(analysisId);
      const dir = getRepoStorageDir(analysisId);
      const inlineGraph = parsed.data.inline_graph as
        | DependencyGraph
        | undefined;
      const inlineChunks = parsed.data.inline_chunks as
        | CodeChunkRecord[]
        | undefined;

      if (!inlineGraph && !cached && !dir) {
        res
          .status(404)
          .json({ error: "Repository analysis revision not found." });
        return;
      }

      try {
        const result = answerQuestionInTypeScript({
          repoStoreDir: dir,
          analysisId,
          question: parsed.data.question,
          focusedNodeId: parsed.data.focused_node_id,
          inlineGraph: inlineGraph || null,
          inlineChunks: inlineChunks || null,
        });
        res.json(result);
      } catch (err) {
        res.status(500).json({ error: (err as Error).message });
      }
    }
  );

  // 10. Quantitative Evaluation & Benchmark Endpoints
  app.get("/api/benchmarks/latest", (_req: Request, res: Response) => {
    try {
      for (const root of [WRITABLE_STORAGE_ROOT, BUNDLED_STORAGE_ROOT]) {
        const benchFile = path.join(root, "benchmarks", "latest_report.json");
        if (fs.existsSync(benchFile)) {
          res.json(readJsonFile(benchFile, {}));
          return;
        }
      }
      res.json({});
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  app.post("/api/benchmarks/run", (_req: Request, res: Response) => {
    try {
      for (const root of [WRITABLE_STORAGE_ROOT, BUNDLED_STORAGE_ROOT]) {
        const benchFile = path.join(root, "benchmarks", "latest_report.json");
        if (fs.existsSync(benchFile)) {
          res.json(readJsonFile(benchFile, {}));
          return;
        }
      }
      res.json({});
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  return app;
}
