import { describe, it, expect } from "vitest";
import { parseSourceFile } from "../src/index.js";

describe("@tracekit/parser dependency and symbol extraction", () => {
  const fileSet = new Set([
    "src/main.ts",
    "src/auth.ts",
    "src/user.ts",
    "src/database.ts",
  ]);

  it("accurately resolves the canonical 4-file TypeScript graph (main -> auth -> user, database)", () => {
    const mainParsed = parseSourceFile(
      "src/main.ts",
      `import { authenticateRequest } from "./auth";\nexport function bootstrap() { app.listen(3000); }`,
      fileSet
    );
    const authParsed = parseSourceFile(
      "src/auth.ts",
      `import { findUser } from "./user";\nimport { dbQuery } from "./database";\n// import { fake } from "./commented";\nexport function authenticateRequest() {}`,
      fileSet
    );

    expect(mainParsed.isEntryPoint).toBe(true);
    expect(mainParsed.imports.map((i) => i.resolvedPath)).toEqual(["src/auth.ts"]);
    expect(authParsed.imports.map((i) => i.resolvedPath)).toEqual([
      "src/user.ts",
      "src/database.ts",
    ]);
    expect(authParsed.exports).toContain("authenticateRequest");
  });
});
