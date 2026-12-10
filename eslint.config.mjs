import js from "@eslint/js";
import { defineConfig } from "eslint/config";
import globals from "globals";
import tseslint from "typescript-eslint";
import { dirname, isAbsolute, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const srcRoot = fileURLToPath(new URL("./src/", import.meta.url));
const layerImports = {
  domain: ["domain"],
  application: ["application", "domain"],
  infrastructure: ["infrastructure", "domain", "config", "data", "generated"],
  config: ["config", "data", "domain", "infrastructure", "generated"],
  data: ["data", "config", "domain", "infrastructure", "generated"],
};
const envImportPaths = ["../../../config", "../../../config/plugins/envs.plugin"];
const envImportFiles = "src/application/services/*/*.ts";
const sharedContracts = "@alunzadev/viggo-contracts";

// Resolve local imports against the importing file: a module named config is not the config layer.
const architecture = {
  rules: {
    "layer-imports": {
      meta: {
        type: "problem",
        schema: [],
        messages: {
          forbidden: "{{layer}} no puede importar {{target}} (docs/arquitectura.md).",
        },
      },
      create(context) {
        const filename = context.physicalFilename;
        const sourceFile = relative(srcRoot, filename).split(sep).join("/");
        const layer = sourceFile.split("/")[0];
        const controller = /^presentation\/routes\/.+\.controller\.ts$/.test(sourceFile);
        const allowed = controller ? ["presentation", "application", "domain", "config"] : layerImports[layer];
        if (!allowed) return {};

        function check(node) {
          const source = node.source?.value;
          if (typeof source !== "string") return;
          const target = source.startsWith(".") || isAbsolute(source)
            ? resolve(dirname(filename), source)
            : source.startsWith("src/") ? resolve(srcRoot, "..", source) : null;
          if (!target) return;
          const targetFile = relative(srcRoot, target).split(sep).join("/");
          const targetLayer = targetFile.split("/")[0];
          const composition = controller && /^presentation\/dependencies(?:\/|$)/.test(targetFile);
          if (allowed.includes(targetLayer) && !composition) return;
          // Keep the existing operational envs and logger imports; the built-in rule checks their names.
          if (layer === "application" && targetLayer === "config" &&
              /^application\/services\/[^/]+\/[^/]+\.ts$/.test(sourceFile) &&
              envImportPaths.includes(source) && node.type === "ImportDeclaration" &&
              node.specifiers.length > 0 && node.specifiers.every((specifier) => specifier.type === "ImportSpecifier")) return;
          context.report({ node: node.source, messageId: "forbidden", data: { layer, target: source } });
        }

        return { ImportDeclaration: check, ExportNamedDeclaration: check, ExportAllDeclaration: check };
      },
    },
  },
};

const externalImportsRule = (allowedPackages, paths = []) => ["error", {
  patterns: [{
    regex: `^(?!\\.{1,2}(?:/|$)|src/|(?:${allowedPackages.join("|")})$).+`,
    caseSensitive: true,
    message: "Solo se permiten los paquetes documentados para esta capa (docs/arquitectura.md).",
  }],
  paths,
}];

const staticImports = ["error",
  { selector: "ImportExpression", message: "Usa imports estáticos para verificar las fronteras de capa." },
  { selector: "CallExpression[callee.name='require']", message: "Usa imports estáticos para verificar las fronteras de capa." },
  { selector: "TSImportEqualsDeclaration", message: "Usa imports ES para verificar las fronteras de capa." },
  { selector: "TSImportType", message: "Usa import type estático para verificar las fronteras de capa." },
];
const applicationPackages = [sharedContracts, "crypto", "node:crypto"];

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
    files: ["src/{domain,application,infrastructure,config,data}/**/*.ts"],
    ignores: ["**/*.test.ts"],
    plugins: { architecture },
    rules: {
      "architecture/layer-imports": "error",
      "no-restricted-syntax": staticImports,
    },
  },
  {
    files: ["src/domain/**/*.ts"],
    ignores: ["**/*.test.ts"],
    rules: { "no-restricted-imports": externalImportsRule([sharedContracts, "zod"]) },
  },
  {
    files: ["src/application/**/*.ts"],
    ignores: ["**/*.test.ts"],
    rules: { "no-restricted-imports": externalImportsRule(applicationPackages) },
  },
  {
    files: [envImportFiles],
    ignores: ["**/*.test.ts"],
    rules: {
      "no-restricted-imports": externalImportsRule(applicationPackages, envImportPaths.map((name) => ({
        name,
        allowImportNames: ["envs", "logger"],
        message: "application solo puede importar envs y logger de config (docs/arquitectura.md).",
      }))),
    },
  },
  {
    files: ["src/presentation/routes/**/*.controller.ts"],
    plugins: { architecture },
    rules: {
      "architecture/layer-imports": "error",
      "no-restricted-syntax": staticImports,
      "no-restricted-imports": ["error", {
        patterns: [{
          regex: "^(?:@prisma|prisma|pg)(?:/|$)",
          message: "Los controllers usan servicios o contratos inyectados; no acceden a Prisma.",
        }],
      }],
    },
  },
  {
    files: ["src/**/*.ts"],
    ignores: ["src/config/plugins/logger.plugin.ts"],
    rules: { "no-console": "error" },
  },
);
