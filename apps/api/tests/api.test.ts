import os from "node:os";
import path from "node:path";
import fs from "node:fs";
import { describe, it, expect } from "vitest";
import { createApiApp } from "../src/index.js";
import {
  buildAndPersistKnowledgeInTypeScript,
  answerQuestionInTypeScript,
} from "../src/serverless-engine.js";
import { PLATFORM_CONFIG } from "@tracekit/config";

const app = createApiApp();
const DEMO_ID = PLATFORM_CONFIG.defaultDemoAnalysisId;

async function invokeExpress(
  method: "GET" | "POST",
  urlPath: string,
  body?: unknown
): Promise<{ status: number; body: Record<string, any> }> {
  const parsedUrl = new URL(urlPath, "http://localhost");
  return await new Promise((resolve, reject) => {
    let statusCode = 200;
    const headers: Record<string, string> = {};

    const req = {
      method,
      url: parsedUrl.pathname + parsedUrl.search,
      originalUrl: parsedUrl.pathname + parsedUrl.search,
      path: parsedUrl.pathname,
      query: Object.fromEntries(parsedUrl.searchParams.entries()),
      headers: { "content-type": "application/json" },
      body: body ?? {},
      get(name: string) {
        return name.toLowerCase() === "content-type"
          ? "application/json"
          : undefined;
      },
    };

    const res = {
      statusCode: 200,
      setHeader(k: string, v: string) {
        headers[k] = String(v);
        return this;
      },
      getHeader(k: string) {
        return headers[k];
      },
      removeHeader(k: string) {
        delete headers[k];
      },
      status(code: number) {
        statusCode = code;
        this.statusCode = code;
        return this;
      },
      json(payload: Record<string, any>) {
        resolve({ status: statusCode, body: payload });
        return this;
      },
      send(payload: any) {
        resolve({
          status: statusCode,
          body: typeof payload === "object" ? payload : { data: payload },
        });
        return this;
      },
      end() {
        resolve({ status: statusCode, body: {} });
        return this;
      },
    };

    (app as unknown as (req: unknown, res: unknown, next: (err?: unknown) => void) => void)(
      req,
      res,
      (err?: unknown) => {
        if (err) reject(err);
        else resolve({ status: 404, body: { error: "Not Found" } });
      }
    );
  });
}

describe("Tracekit Express API Gateway Integration Tests", () => {
  it("returns gateway health status", async () => {
    const res = await invokeExpress("GET", "/api/health");
    expect(res.status).toBe(200);
    expect(res.body.status).toBe("ok");
  });

  it("lists analyzed repositories excluding synthetic demo placeholders", async () => {
    const res = await invokeExpress("GET", "/api/repo/list");
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.repositories)).toBe(true);
    expect(
      res.body.repositories.every(
        (r: { source_type: string }) => r.source_type !== "demo"
      )
    ).toBe(true);
  });

  it("ingests an uploaded project folder via POST /api/repo/analyze (source_type: upload) and returns the complete stateless bundle", async () => {
    const res = await invokeExpress("POST", "/api/repo/analyze", {
      source_type: "upload",
      folder_name: "my-uploaded-service",
      uploaded_files: {
        "my-uploaded-service/src/index.ts":
          'import { handleAuth } from "./auth";\napp.listen(8080);\n',
        "my-uploaded-service/src/auth.ts":
          'import { queryUser } from "./db";\nexport function handleAuth() { return queryUser(); }\n',
        "my-uploaded-service/src/db.ts":
          "export function queryUser() { return { id: 1 }; }\n",
      },
    });
    expect(res.status).toBe(200);
    expect(res.body.analysis_id).toContain("my-uploaded-service");
    expect(res.body.bundle).toBeDefined();
    expect(res.body.bundle.graph.nodes).toHaveLength(3);
    expect(res.body.bundle.graph.edges).toHaveLength(2);
    expect(
      res.body.bundle.architecture_summary.sections.project_overview
    ).toBeDefined();
  });

  it("rejects malicious or non-GitHub URLs on POST /api/repo/analyze", async () => {
    const res = await invokeExpress("POST", "/api/repo/analyze", {
      source_type: "github",
      url: "file:///etc/passwd",
    });
    expect(res.status).toBe(400);
    expect(res.body.error).toContain("GitHub HTTPS URL");
  });

  it("returns the 6-part Whole-Codebase Understanding dossier on GET /api/repo/:id/understand", async () => {
    const res = await invokeExpress("GET", `/api/repo/${DEMO_ID}/understand`);
    expect(res.status).toBe(200);
    const sections = res.body.architecture_summary?.sections;
    expect(sections).toBeDefined();
    expect(sections.project_overview).toBeDefined();
    expect(sections.architecture_overview).toBeDefined();
    expect(sections.how_it_works).toBeDefined();
    expect(Array.isArray(sections.module_breakdown)).toBe(true);
    expect(sections.developer_onboarding).toBeDefined();
    expect(sections.technical_assessment).toBeDefined();
  });

  it("executes direct and transitive Change-Impact Analysis on POST /api/repo/:id/impact", async () => {
    const res = await invokeExpress("POST", `/api/repo/${DEMO_ID}/impact`, {
      target_id: "src/auth/auth.service.ts",
    });
    expect(res.status).toBe(200);
    expect(res.body.target_id).toBe("src/auth/auth.service.ts");
    const directFiles = res.body.direct_dependents.map(
      (d: { file_path: string }) => d.file_path
    );
    expect(directFiles).toContain("src/auth/auth.middleware.ts");
    expect(directFiles).toContain("src/api/auth.controller.ts");
    expect(res.body.impact_score).toBeGreaterThan(0);
  });

  it("returns grounded citations and graph node highlights on POST /api/repo/:id/chat", async () => {
    const res = await invokeExpress("POST", `/api/repo/${DEMO_ID}/chat`, {
      question:
        "If I modify the authentication service, what should I inspect before merging?",
    });
    expect(res.status).toBe(200);
    expect(res.body.citations.length).toBeGreaterThan(0);
    expect(res.body.confirmed_facts.length).toBeGreaterThan(0);
    expect(res.body.highlight_node_ids).toContain("src/auth/auth.service.ts");
  });

  it("loads measured real-repository benchmark evaluation results on GET /api/benchmarks/latest", async () => {
    const res = await invokeExpress("GET", "/api/benchmarks/latest");
    expect(res.status).toBe(200);
    expect(res.body.all_passed).toBe(true);
    expect(Array.isArray(res.body.corpus_repositories)).toBe(true);
    expect(res.body.corpus_repositories.length).toBe(5);
    expect(Array.isArray(res.body.documented_failure_modes)).toBe(true);
    expect(res.body.documented_failure_modes.length).toBeGreaterThan(0);
    expect(res.body.summary_cards.parser_f1_pct).toBeGreaterThanOrEqual(88);
    expect(res.body.summary_cards.parser_f1_pct).toBeLessThan(100);
  });

  it("blocks path traversal attempts on GET /api/repo/:id/file", async () => {
    const res = await invokeExpress(
      "GET",
      `/api/repo/${DEMO_ID}/file?path=../../etc/passwd`
    );
    expect(res.status).toBe(400);
  });

  it("supports module and language filtering on GET /api/repo/:id/graph", async () => {
    const res = await invokeExpress(
      "GET",
      `/api/repo/${DEMO_ID}/graph?module=auth&language=TypeScript`
    );
    expect(res.status).toBe(200);
    expect(res.body.nodes.length).toBeGreaterThan(0);
    expect(
      res.body.nodes.every((n: { module_id: string }) => n.module_id === "auth")
    ).toBe(true);
  });

  it("executes pure-TypeScript Vercel Serverless Engine knowledge synthesis and Q&A without Python", () => {
    const tmpDir = path.join(
      os.tmpdir(),
      `tracekit_serverless_test_${Date.now()}`
    );
    try {
      const files = {
        "src/main.ts": 'import { authenticate } from "./auth";\napp.listen(3000);\n',
        "src/auth.ts": 'import { queryDb } from "./db";\nexport function authenticate() { return queryDb(); }\n',
        "src/db.ts": "export function queryDb() { return true; }\n",
      };
      const built = buildAndPersistKnowledgeInTypeScript({
        storageRoot: tmpDir,
        analysisId: "serverless-repo_abc1234",
        repoId: "serverless-repo",
        repoName: "serverless-repo",
        sourceType: "github",
        sourceUrlOrPath: "https://github.com/acme/serverless-repo",
        branch: "main",
        commitSha: "abc1234",
        fileMap: files,
      });
      expect(built.analysis_id).toBe("serverless-repo_abc1234");

      const qa = answerQuestionInTypeScript({
        repoStoreDir: path.join(
          tmpDir,
          "RepositoryKnowledge",
          "serverless-repo_abc1234"
        ),
        analysisId: "serverless-repo_abc1234",
        question: "Where is authenticate implemented and what does it depend on?",
      });
      expect(qa.is_unanswerable).toBe(false);
      expect((qa.citations as Array<{ file_path: string }>).length).toBeGreaterThan(0);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
