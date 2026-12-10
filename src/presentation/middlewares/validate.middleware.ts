import type { RequestHandler } from "express";
import type { ZodType } from "zod";
import { ErrorService } from "../helpers/error.service";

type RequestSchemas = {
  params?: ZodType;
  query?: ZodType;
  body?: ZodType;
  headers?: ZodType;
  errorCode?: string;
  /** "ignore" drops undeclared body fields instead of answering 400 (documented per route in docs/arquitectura.md). */
  unknownBody?: "reject" | "ignore";
};

const PARTS = ["params", "query", "body", "headers"] as const;

/** Top-level keys of an object schema; null when it accepts any key (loose) or is not an object. */
const objectKeys = (schema: ZodType): Set<string> | null => {
  const def = (schema as unknown as { def?: Record<string, unknown> }).def;
  if (!def) return null;
  if (def.type === "object") {
    const catchall = def.catchall as { def?: { type?: string } } | undefined;
    if (catchall && catchall.def?.type !== "never") return null;
    return new Set(Object.keys(def.shape as Record<string, unknown>));
  }
  if (def.type === "pipe") return objectKeys(def.in as ZodType);
  if (def.innerType) return objectKeys(def.innerType as ZodType);
  return null;
};

/** Body fields the schema does not declare; fields sent as undefined do not count. */
const unknownFields = (schema: ZodType, input: unknown): string[] => {
  if (!input || typeof input !== "object" || Array.isArray(input)) return [];
  const keys = objectKeys(schema);
  if (!keys) return [];
  return Object.entries(input).filter(([key, value]) => value !== undefined && !keys.has(key)).map(([key]) => key);
};

/** Validates and replaces params, query and body; the controller receives them already parsed. */
export const validate =
  (schemas: RequestSchemas): RequestHandler =>
  (req, res, next) => {
    for (const part of PARTS) {
      const schema = schemas[part];
      if (!schema) continue;
      const input = part === "body" && req.body === undefined ? {} : req[part];
      const unknown = part === "body" && schemas.unknownBody !== "ignore" ? unknownFields(schema, input) : [];
      if (unknown.length) {
        const fields = unknown.map((field) => ({ field, message: "Campo no permitido" }));
        return ErrorService.send(res, 400, `Campos no permitidos: ${unknown.join(", ")}`, schemas.errorCode ?? "VALIDATION_ERROR", { fields });
      }
      const result = schema.safeParse(input);
      if (!result.success) {
        const fields = result.error.issues.map((issue) => ({ field: issue.path.join("."), message: issue.message }));
        return ErrorService.send(
          res,
          400,
          fields[0]?.message ?? "Datos inválidos",
          schemas.errorCode ?? "VALIDATION_ERROR",
          { fields },
        );
      }
      Object.defineProperty(req, part, { value: result.data, writable: true, configurable: true, enumerable: true });
    }
    next();
  };
