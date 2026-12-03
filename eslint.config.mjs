import js from "@eslint/js";
import { defineConfig } from "eslint/config";
import globals from "globals";
import tseslint from "typescript-eslint";

// Module subfolders can share a layer's name (domain/datasources/config): those are not the layer.
const MODULE_FOLDERS = ["datasources", "repositories", "entities", "dtos", "policies", "ports", "services", "routes"];

const layerRule = (message, layers, packages = [], packagePatterns = [], extraPatterns = []) => ({
  "no-restricted-imports": [
    "error",
    {
      patterns: [
        {
          regex: `(?:^|(?<!/(?:${MODULE_FOLDERS.join("|")}))/)(?:${layers.join("|")})(?:/|$)`,
          message,
        },
        ...packagePatterns.map((group) => ({ group: [group], message })),
        ...extraPatterns,
      ],
      paths: packages.map((name) => ({ name, message })),
    },
  ],
});

export default defineConfig(
  { ignores: ["dist", "node_modules", "public", "src/public", "src/generated", "backups", "coverage", "**/*.js", "**/*.mjs"] },
  {
    files: ["src/**/*.ts", "tests/**/*.ts", "scripts/**/*.ts", "prisma/**/*.ts"],
    extends: [js.configs.recommended, tseslint.configs.recommended],
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "module",
      globals: { ...globals.node, ...globals.es2021 },
    },
    rules: {
      "@typescript-eslint/no-unused-vars": ["warn", {
        argsIgnorePattern: "^_",
        caughtErrorsIgnorePattern: "^_",
        varsIgnorePattern: "^_",
      }],
    },
  },
  { files: ["src/**/*.ts"], rules: { "@typescript-eslint/no-explicit-any": "error" } },
  { files: ["tests/**/*.ts", "**/*.test.ts"], rules: { "@typescript-eslint/no-explicit-any": "off" } },
  {
    files: ["src/domain/**/*.ts"],
    ignores: ["**/*.test.ts"],
    rules: layerRule(
      "domain no depende de otras capas, código generado ni paquetes técnicos (docs/arquitectura.md).",
      ["application", "infrastructure", "presentation", "data", "config", "generated"],
      ["express", "@prisma/client", "@prisma/adapter-pg", "pg", "socket.io", "jsonwebtoken", "bcryptjs", "cors"],
      ["@prisma/*"],
    ),
  },
  {
    files: ["src/infrastructure/**/*.ts"],
    ignores: ["**/*.test.ts"],
    rules: layerRule("infrastructure implementa contratos de domain y no conoce application ni presentation (docs/arquitectura.md).", ["application", "presentation"]),
  },
  {
    files: ["src/application/**/*.ts"],
    ignores: ["**/*.test.ts"],
    rules: layerRule(
      "application usa contratos y policies de domain; no conoce HTTP, infraestructura ni base de datos (docs/arquitectura.md).",
      ["infrastructure", "presentation", "data", "generated"],
      ["express", "@prisma/client", "@prisma/adapter-pg", "pg", "socket.io", "bcryptjs", "jsonwebtoken"],
      ["@prisma/*"],
      [
        {
          regex: "(?:^|/)config(?:/index)?$",
          allowImportNames: ["envs"],
          message: "application solo importa de config las variables de entorno (envs) (docs/arquitectura.md).",
        },
        ...["bcrypt", "jwt"].map((plugin) => ({
          group: [`**/config/plugins/${plugin}.plugin`, `**/config/plugins/${plugin}.plugin.*`],
          message: `application no importa ${plugin}.plugin; usa un puerto de domain/ports (docs/arquitectura.md).`,
        })),
      ],
    ),
  },
  {
    files: ["src/config/**/*.ts", "src/data/**/*.ts"],
    ignores: ["**/*.test.ts"],
    rules: layerRule("config y data no dependen de presentation (docs/arquitectura.md).", ["presentation"]),
  },
);
