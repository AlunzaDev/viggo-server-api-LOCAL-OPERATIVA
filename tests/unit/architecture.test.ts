import { ESLint } from "eslint";
import { describe, expect, it } from "vitest";

const eslint = new ESLint();
const architectureRules = new Set([
  "architecture/layer-imports",
  "no-restricted-imports",
  "no-restricted-syntax",
]);

const restrictions = async (filePath: string, source: string) => {
  const [result] = await eslint.lintText(source, { filePath });
  expect(result.messages.filter((message) => message.fatal)).toEqual([]);
  return result.messages
    .map((message) => message.ruleId)
    .filter((ruleId): ruleId is string => ruleId !== null && architectureRules.has(ruleId));
};

const application = "src/application/services/auth/architecture-probe.ts";
const domain = "src/domain/repositories/config/architecture-probe.ts";
const infrastructure = "src/infrastructure/auth/architecture-probe.ts";

describe("architecture import boundaries", () => {
  it("allows domain contracts and internal modules named config", async () => {
    expect(await restrictions(domain, `export * from "../../datasources/config/config-sync.datasource";`)).toEqual([]);
    expect(await restrictions(domain, `export { MODULE_TYPES } from "@alunzadev/viggo-contracts";`)).toEqual([]);
    expect(await restrictions("src/application/services/index.ts", `export * from "./config/config-sync.service";`)).toEqual([]);
    expect(await restrictions(application, `export * from "../../../domain/repositories/config/config-sync.repository";`)).toEqual([]);
    expect(await restrictions(infrastructure, `export * from "../../domain/repositories/config/config-sync.repository";`)).toEqual([]);
  });

  it("rejects forbidden layers even through normalized paths, type imports and reexports", async () => {
    expect(await restrictions(domain, `import type { AuthService } from "../../../application/services/auth/auth.service";`)).toContain("architecture/layer-imports");
    expect(await restrictions(application, `export * from "../../../domain/../infrastructure/auth/token-signer";`)).toContain("architecture/layer-imports");
    expect(await restrictions(application, `import { buildAuthController } from "../../../presentation/dependencies";`)).toContain("architecture/layer-imports");
    expect(await restrictions(infrastructure, `export * from "../../presentation/sockets/socket-server";`)).toContain("architecture/layer-imports");
    expect(await restrictions(infrastructure, `export * from "../../application/services";`)).toContain("architecture/layer-imports");
    expect(await restrictions("src/data/postgres/architecture-probe.ts", `export * from "../../application/services";`)).toContain("architecture/layer-imports");
  });

  it("allows only the existing named envs imports from config", async () => {
    for (const path of ["../../../config", "../../../config/plugins/envs.plugin"]) {
      expect(await restrictions(application, `import { envs } from "${path}";`)).toEqual([]);
      expect(await restrictions(application, `import { envs, JwtPlugin } from "${path}";`)).toContain("no-restricted-imports");
      expect(await restrictions(application, `import * as config from "${path}";`)).toContain("architecture/layer-imports");
      expect(await restrictions(application, `import "${path}";`)).toContain("architecture/layer-imports");
    }
    expect(await restrictions(application, `import { JwtPlugin } from "../../../config/plugins/jwt.plugin";`)).toContain("architecture/layer-imports");
    expect(await restrictions(application, `export { envs } from "../../../config";`)).toContain("architecture/layer-imports");
    expect(await restrictions(domain, `import { envs } from "../../../config";`)).toContain("architecture/layer-imports");
  });

  it("rejects technical packages in domain and application, including subpaths", async () => {
    for (const packageName of ["express", "@prisma/client/runtime/library", "pg", "socket.io", "multer", "bcryptjs", "jsonwebtoken"]) {
      const source = `import "${packageName}";`;
      expect(await restrictions(domain, source)).toContain("no-restricted-imports");
      expect(await restrictions(application, source)).toContain("no-restricted-imports");
    }
    expect(await restrictions(domain, `import { randomUUID } from "node:crypto";`)).toContain("no-restricted-imports");
    expect(await restrictions(application, `import { randomUUID } from "node:crypto";`)).toEqual([]);
    expect(await restrictions(application, `import { randomBytes } from "crypto";`)).toEqual([]);
  });

  it("checks non-static import syntax and keeps composition outside controllers", async () => {
    expect(await restrictions(application, `void import("../../../infrastructure/auth/token-signer.js");`)).toContain("no-restricted-syntax");
    expect(await restrictions(application, `type Token = import("jsonwebtoken").JwtPayload;`)).toContain("no-restricted-syntax");
    expect(await restrictions(application, `require("bcryptjs");`)).toContain("no-restricted-syntax");
    const controller = "src/presentation/routes/auth/architecture-probe.controller.ts";
    expect(await restrictions(controller, `import { PostgresDatabase } from "../../../data/postgres";`)).toContain("architecture/layer-imports");
    expect(await restrictions(controller, `import { buildAuthController } from "../../dependencies";`)).toContain("architecture/layer-imports");
    expect(await restrictions(controller, `import { Prisma } from "@prisma/client";`)).toContain("no-restricted-imports");
    expect(await restrictions("src/presentation/dependencies/technical.dependencies.ts", `void import("../sockets/socket-server.js");`)).toEqual([]);
  });
});
