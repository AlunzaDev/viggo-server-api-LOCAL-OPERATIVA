import {
  LoginCorreoInputSchema,
  LoginTelefonoInputSchema,
  UpdateBarrierBlasterHighScoreInputSchema,
} from "../../../domain/dtos";
import { AuthSessionSchema } from "../../openapi/auth-schemas";
import type { ApiDocs } from "../../openapi/document";
import { ACCESS, defineRoute, jsonBody, jsonResponse as json } from "../../openapi/common";
import { z } from "../../openapi/zod";

const tags = ["Autenticación"];

export const authDocs: ApiDocs = (registry) => {
  registry.registerPath(defineRoute({
    method: "post", path: "/api/auth/login-correo", tags, summary: "Iniciar sesión por correo",
    access: ACCESS.public, request: jsonBody(LoginCorreoInputSchema), errors: [403, 502, 503],
    responses: { 200: json(AuthSessionSchema, "Sesión iniciada") },
  }));
  registry.registerPath(defineRoute({
    method: "post", path: "/api/auth/login-telefono", tags, summary: "Iniciar sesión por teléfono",
    access: ACCESS.public, request: jsonBody(LoginTelefonoInputSchema), errors: [403, 502, 503],
    responses: { 200: json(AuthSessionSchema, "Sesión iniciada") },
  }));
  registry.registerPath(defineRoute({
    method: "post", path: "/api/auth/renew", tags, summary: "Renovar la sesión",
    access: ACCESS.session,
    responses: { 200: json(AuthSessionSchema, "Sesión renovada") },
  }));
  registry.registerPath(defineRoute({
    method: "patch", path: "/api/auth/me/barrier-blaster-high-score", tags,
    summary: "Actualizar la puntuación máxima del juego", access: ACCESS.session,
    request: jsonBody(UpdateBarrierBlasterHighScoreInputSchema),
    responses: {
      200: json(z.strictObject({ barrierBlasterHighScore: z.number().int() }), "Puntuación actualizada"),
    },
  }));
};
