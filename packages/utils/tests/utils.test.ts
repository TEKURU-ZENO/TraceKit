import { describe, it, expect } from "vitest";
import {
  validateGitHubUrl,
  isPathInsideRoot,
  redactSecrets,
  createAnalysisId,
} from "../src/index.js";

describe("@tracekit/utils security and validation", () => {
  it("allows valid public GitHub HTTPS URLs", () => {
    const res = validateGitHubUrl("https://github.com/vercel/turborepo");
    expect(res.valid).toBe(true);
    expect(res.owner).toBe("vercel");
    expect(res.repo).toBe("turborepo");
    expect(res.normalizedUrl).toBe("https://github.com/vercel/turborepo.git");
  });

  it("rejects non-GitHub, SSH, file://, and traversal URLs", () => {
    expect(validateGitHubUrl("git@github.com:vercel/turborepo.git").valid).toBe(false);
    expect(validateGitHubUrl("file:///etc/passwd").valid).toBe(false);
    expect(validateGitHubUrl("http://127.0.0.1:8080/admin").valid).toBe(false);
    expect(validateGitHubUrl("https://github.com/../secret").valid).toBe(false);
  });

  it("enforces path traversal boundaries", () => {
    expect(isPathInsideRoot("/repo/root", "src/auth/auth.service.ts")).toBe(true);
    expect(isPathInsideRoot("/repo/root", "../../etc/passwd")).toBe(false);
  });

  it("redacts API keys and secrets from code snippets", () => {
    const raw = `const key = "sk-1234567890abcdefghijklmnop";\nconst jwt_secret = "super_secret_jwt_value_999";`;
    const clean = redactSecrets(raw);
    expect(clean).toContain("[REDACTED_OPENAI_KEY]");
    expect(clean).toContain("[REDACTED_SECRET]");
    expect(clean).not.toContain("sk-1234567890abcdefghijklmnop");
  });

  it("creates deterministic revision-scoped analysis IDs", () => {
    const id1 = createAnalysisId("https://github.com/acme/platform", "9f8e7d6c5b4a");
    const id2 = createAnalysisId("https://github.com/acme/platform", "9f8e7d6c5b4a");
    const idDiffCommit = createAnalysisId("https://github.com/acme/platform", "11223344");
    expect(id1).toBe(id2);
    expect(id1).not.toBe(idDiffCommit);
  });
});
