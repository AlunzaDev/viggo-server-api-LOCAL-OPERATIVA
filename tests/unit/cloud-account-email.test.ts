import express from "express";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { CloudAccountEmailService } from "../../src/application/services/auth/cloud-account-email.service";
import { AccountEmailSchema } from "../../src/domain/dtos";
import { adminHttpClient } from "../../src/infrastructure/admin/admin-http-client";
import { validate } from "../../src/presentation/middlewares/validate.middleware";
import { AccountEmailController } from "../../src/presentation/routes/auth/account-email.controller";

// LOCAL-OPERATIVA#40: the cloud sends the account emails; the local API forwards and repeats its answer.
type CloudCall = { path: string; body: unknown };
let cloudAnswer: { status: number; body: unknown } = { status: 200, body: { message: "ok" } };
const calls: CloudCall[] = [];

const listen = (app: express.Express) =>
  new Promise<Server>((resolve) => {
    const server = app.listen(0, "127.0.0.1", () => resolve(server));
  });
const urlOf = (server: Server) => `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

let cloud: Server;
let local: Server;
let base = "";

const startLocal = async (cloudApiUrl: string) => {
  const controller = new AccountEmailController(new CloudAccountEmailService(adminHttpClient, cloudApiUrl));
  const app = express();
  app.use(express.json());
  app.post("/api/auth/forgot-password", validate({ body: AccountEmailSchema }), controller.forgotPassword);
  app.post("/api/auth/resend-validation-email", validate({ body: AccountEmailSchema }), controller.resendValidationEmail);
  return listen(app);
};

const post = async (path: string, body: unknown, target = base) => {
  const response = await fetch(`${target}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return { status: response.status, body: (await response.json()) as Record<string, unknown> };
};

beforeAll(async () => {
  const app = express();
  app.use(express.json());
  app.post(/.*/, (req, res) => {
    calls.push({ path: req.path, body: req.body });
    res.status(cloudAnswer.status).json(cloudAnswer.body);
  });
  cloud = await listen(app);
  local = await startLocal(`${urlOf(cloud)}/`);
  base = urlOf(local);
});

afterAll(async () => {
  for (const server of [local, cloud]) await new Promise<void>((resolve) => server.close(() => resolve()));
});

beforeEach(() => {
  calls.length = 0;
  cloudAnswer = { status: 200, body: { message: "Si el correo existe, enviaremos un enlace." } };
});

describe("account emails through the cloud", () => {
  it.each(["/api/auth/forgot-password", "/api/auth/resend-validation-email"])("%s forwards the address and repeats the cloud message", async (path) => {
    expect(await post(path, { correo: "  Ana@Example.TEST " })).toEqual({
      status: 200,
      body: { message: "Si el correo existe, enviaremos un enlace." },
    });
    expect(calls).toEqual([{ path, body: { correo: "ana@example.test" } }]);
  });

  it("does not call the cloud without an address", async () => {
    expect((await post("/api/auth/forgot-password", { correo: " " })).status).toBe(400);
    expect(calls).toEqual([]);
  });

  it("repeats the message and code of a cloud error; a cloud failure is a 502", async () => {
    cloudAnswer = { status: 429, body: { message: "Demasiadas solicitudes", code: "RATE_LIMITED" } };
    expect(await post("/api/auth/forgot-password", { correo: "ana@example.test" })).toMatchObject({
      status: 429,
      body: { message: "Demasiadas solicitudes", code: "RATE_LIMITED" },
    });
    cloudAnswer = { status: 500, body: { error: "No se pudo enviar el correo" } };
    expect(await post("/api/auth/forgot-password", { correo: "ana@example.test" })).toMatchObject({
      status: 502,
      body: { message: "No se pudo enviar el correo", code: "CLOUD_ERROR" },
    });
  });

  it("answers 503 when the cloud answer is not usable", async () => {
    cloudAnswer = { status: 502, body: "<html>Bad gateway</html>" };
    expect(await post("/api/auth/forgot-password", { correo: "ana@example.test" })).toMatchObject({
      status: 503,
      body: { message: "Sin conexión con la nube; intenta más tarde.", code: "CLOUD_UNAVAILABLE" },
    });
  });

  it("answers 503 when the cloud cannot be reached", async () => {
    const offline = await startLocal("http://127.0.0.1:9");
    try {
      expect(await post("/api/auth/resend-validation-email", { correo: "ana@example.test" }, urlOf(offline))).toMatchObject({
        status: 503,
        body: { message: "Sin conexión con la nube; intenta más tarde.", code: "CLOUD_UNAVAILABLE" },
      });
    } finally {
      await new Promise<void>((resolve) => offline.close(() => resolve()));
    }
  });
});
