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

  it("extracts Python classes, functions, and relative dotted imports accurately", () => {
    const pyFiles = new Set([
      "httpx/__init__.py",
      "httpx/_client.py",
      "httpx/_models.py",
      "httpx/_auth.py",
    ]);
    const clientParsed = parseSourceFile(
      "httpx/_client.py",
      `from ._models import Request, Response\nfrom ._auth import Auth\nclass Client:\n    pass\nclass AsyncClient:\n    pass\ndef request():\n    pass\n`,
      pyFiles
    );
    expect(clientParsed.language).toBe("Python");
    expect(clientParsed.imports.map((i) => i.resolvedPath)).toEqual([
      "httpx/_models.py",
      "httpx/_auth.py",
    ]);
    expect(clientParsed.exports).toContain("Client");
    expect(clientParsed.exports).toContain("AsyncClient");
  });

  it("ignores imports inside block and single-line comments", () => {
    const commented = parseSourceFile(
      "src/auth.ts",
      `/* import { findUser } from "./user"; */\n// import { dbQuery } from "./database";\nexport const active = true;`,
      fileSet
    );
    expect(commented.imports).toHaveLength(0);
    expect(commented.exports).toEqual(["active"]);
  });

  it("resolves workspace @/ alias imports and CommonJS require() calls", () => {
    const aliasParsed = parseSourceFile(
      "src/main.ts",
      `import { findUser } from "@/user";\nconst db = require("./database");`,
      fileSet
    );
    expect(aliasParsed.imports.map((i) => i.resolvedPath)).toEqual([
      "src/user.ts",
      "src/database.ts",
    ]);
  });
});
