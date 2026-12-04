import type { RequestHandler } from "express";
import type { ZodType } from "zod";
import { ErrorService } from "../helpers/error.service";

type RequestSchemas = { params?: ZodType; query?: ZodType; body?: ZodType };

const PARTS = ["params", "query", "body"] as const;

/** Validates and replaces params, query and body; the controller receives them already parsed. */
export const validate =
  (schemas: RequestSchemas): RequestHandler =>
  (req, res, next) => {
    for (const part of PARTS) {
      const schema = schemas[part];
      if (!schema) continue;
      const input = part === "body" && req.body === undefined ? {} : req[part];
      const result = schema.safeParse(input);
      if (!result.success) {
        const fields = result.error.issues.map((issue) => ({ field: issue.path.join("."), message: issue.message }));
        return ErrorService.send(res, 400, fields[0]?.message ?? "Datos inválidos", "VALIDATION_ERROR", { fields });
      }
      Object.defineProperty(req, part, { value: result.data, writable: true, configurable: true, enumerable: true });
    }
    next();
  };
