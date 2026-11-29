import { describe, it, expect } from "vitest";
import { parseSourceFile } from "@tracekit/parser";
import { buildDependencyGraph, analyzeChangeImpact } from "../src/index.js";

describe("@tracekit/graph-engine graph construction and change-impact analysis", () => {
  const fileSet = new Set([
    "src/main.ts",
    "src/auth.ts",
    "src/user.ts",
    "src/database.ts",
  ]);

  const files = [
    parseSourceFile("src/main.ts", `import { auth } from "./auth";\napp.listen(3000);`, fileSet),
    parseSourceFile(
      "src/auth.ts",
      `import { getUser } from "./user";\nimport { query } from "./database";\nexport function auth() {}`,
      fileSet
    ),
    parseSourceFile(
      "src/user.ts",
      `import { query } from "./database";\nexport function getUser() {}`,
      fileSet
    ),
    parseSourceFile("src/database.ts", `export function query() {}`, fileSet),
  ];

  const graph = buildDependencyGraph("test-repo_1234567", files);

  it("constructs exact directed edges and in/out degrees", () => {
    expect(graph.nodes).toHaveLength(4);
    expect(graph.edges).toHaveLength(4);
    const dbNode = graph.nodes.find((n) => n.id === "src/database.ts")!;
    expect(dbNode.in_degree).toBe(2); // auth.ts and user.ts import database.ts
    expect(dbNode.out_degree).toBe(0);
  });

  it("identifies direct and transitive dependents when database.ts changes", () => {
    const impact = analyzeChangeImpact(graph, "src/database.ts");
    const directIds = impact.direct_dependents.map((d) => d.node_id).sort();
    const transitiveIds = impact.transitive_dependents.map((d) => d.node_id).sort();

    expect(directIds).toEqual(["src/auth.ts", "src/user.ts"]);
    expect(transitiveIds).toEqual(["src/main.ts"]);
    expect(impact.all_affected_node_ids.sort()).toEqual([
      "src/auth.ts",
      "src/main.ts",
      "src/user.ts",
    ]);
    expect(impact.impact_score).toBeGreaterThan(50);
  });

  it("returns 0 affected dependents when a root entry point (src/main.ts) changes", () => {
    const impact = analyzeChangeImpact(graph, "src/main.ts");
    expect(impact.direct_dependents).toHaveLength(0);
    expect(impact.transitive_dependents).toHaveLength(0);
    expect(impact.impact_score).toBe(0);
  });

  it("handles unknown target IDs gracefully without throwing", () => {
    const impact = analyzeChangeImpact(graph, "src/nonexistent.ts");
    expect(impact.target_node).toBeNull();
    expect(impact.all_affected_node_ids).toHaveLength(0);
  });
});
