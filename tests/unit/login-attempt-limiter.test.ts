import express from "express";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, describe, expect, it } from "vitest";
import { loginAttemptLimiter, rateLimitMiddleware } from "../../src/presentation/middlewares/rate-limit.middleware";

const PASSWORD = "correcta";
const servers: Server[] = [];

const listen = (app: express.Express) =>
  new Promise<Server>((resolve) => {
    const server = app.listen(0, "127.0.0.1", () => {
      servers.push(server);
      resolve(server);
    });
  });
const urlOf = (server: Server) => `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

const post = async (server: Server, path: string, body: unknown, headers: Record<string, string> = {}) => {
  const response = await fetch(`${urlOf(server)}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
  return {
    status: response.status,
    retryAfter: response.headers.get("Retry-After"),
    body: (await response.json()) as Record<string, unknown>,
  };
};

const startLogin = async (options: {
  maxFailuresPerAccount: number;
  maxFailuresPerIp: number;
  accountField?: "correo" | "telefono";
}) => {
  const accountField = options.accountField ?? "correo";
  const app = express();
  app.use(express.json());
  app.post(
    "/login",
    loginAttemptLimiter({ windowMs: 60_000, ...options, accountField }),
    (req, res) => {
      const account = req.body?.[accountField];
      const password = req.body?.password;
      if (typeof account !== "string" || !account.trim() || !password) {
        return res.status(400).json({ ok: false });
      }
      if (password === "unavailable") return res.status(503).json({ ok: false });
      if (password === "forbidden") return res.status(403).json({ ok: false });
      return password === PASSWORD
        ? res.status(200).json({ ok: true })
        : res.status(401).json({ ok: false });
    },
  );
  const server = await listen(app);
  return (account: unknown, password: string, headers: Record<string, string> = {}, path = "/login") =>
    post(server, path, { [accountField]: account, password }, headers);
};

afterEach(async () => {
  for (const server of servers.splice(0)) {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

describe("loginAttemptLimiter", () => {
  it.each(["correo", "telefono"] as const)("blocks %s after the allowed failures", async (accountField) => {
    const login = await startLogin({ maxFailuresPerAccount: 3, maxFailuresPerIp: 100, accountField });
    const account = accountField === "correo" ? "ana@viggo.test" : "5551234567";

    for (let attempt = 0; attempt < 3; attempt += 1) {
      expect((await login(account, "mal")).status).toBe(401);
    }

    const blocked = await login(account, PASSWORD);
    expect(blocked.status).toBe(429);
    expect(Number(blocked.retryAfter)).toBeGreaterThan(0);
    expect(Number(blocked.retryAfter)).toBeLessThanOrEqual(60);
    expect(blocked.body).toMatchObject({ statusCode: 429, code: "TOO_MANY_REQUESTS" });
    expect((await login(`  ${account.toUpperCase()} `, PASSWORD)).status).toBe(429);
    expect((await login(account, PASSWORD, {}, "/LOGIN/")).status).toBe(429);
  });

  it("does not count successes and clears account failures on success", async () => {
    const login = await startLogin({ maxFailuresPerAccount: 2, maxFailuresPerIp: 100 });
    const account = "ana@viggo.test";

    for (let attempt = 0; attempt < 3; attempt += 1) {
      expect((await login(account, PASSWORD)).status).toBe(200);
    }

    expect((await login(account, "mal")).status).toBe(401);
    expect((await login(account, PASSWORD)).status).toBe(200);
    expect((await login(account, "mal")).status).toBe(401);
    expect((await login(account, PASSWORD)).status).toBe(200);
  });

  it("does not count 400 or 503 responses", async () => {
    const login = await startLogin({ maxFailuresPerAccount: 1, maxFailuresPerIp: 1 });
    const account = "ana@viggo.test";

    for (let attempt = 0; attempt < 3; attempt += 1) {
      expect((await login(account, "")).status).toBe(400);
      expect((await login(account, "unavailable")).status).toBe(503);
    }
    expect((await login({ toString: null }, PASSWORD)).status).toBe(400);
    expect((await login(account, PASSWORD)).status).toBe(200);
  });

  it("does not count 403 responses: they come after a right password", async () => {
    const login = await startLogin({ maxFailuresPerAccount: 1, maxFailuresPerIp: 1 });
    for (let attempt = 0; attempt < 3; attempt += 1) {
      expect((await login("ana@viggo.test", "forbidden")).status).toBe(403);
    }
    expect((await login("ana@viggo.test", PASSWORD)).status).toBe(200);
  });

  it("blocks password spraying per IP despite forged forwarding headers", async () => {
    const login = await startLogin({ maxFailuresPerAccount: 100, maxFailuresPerIp: 3 });

    for (let attempt = 0; attempt < 3; attempt += 1) {
      expect((await login(`u${attempt}@viggo.test`, "mal", {
        "X-Forwarded-For": `192.0.2.${attempt + 1}`,
      })).status).toBe(401);
    }

    const blocked = await login("otro@viggo.test", PASSWORD, { "X-Forwarded-For": "192.0.2.99" });
    expect(blocked.status).toBe(429);
    expect(Number(blocked.retryAfter)).toBeGreaterThan(0);
  });
});

describe("rateLimitMiddleware", () => {
  it("ignores forged X-Forwarded-For headers", async () => {
    const app = express();
    app.post("/limited", rateLimitMiddleware({ windowMs: 60_000, maxRequests: 2 }), (_req, res) =>
      res.status(200).json({ ok: true }),
    );
    const server = await listen(app);
    const send = (ip: string) => post(server, "/limited", {}, { "X-Forwarded-For": ip });

    expect((await send("192.0.2.1")).status).toBe(200);
    expect((await send("192.0.2.2")).status).toBe(200);
    const blocked = await send("192.0.2.3");
    expect(blocked.status).toBe(429);
    expect(Number(blocked.retryAfter)).toBeGreaterThan(0);
    expect(blocked.body).toMatchObject({ statusCode: 429, code: "TOO_MANY_REQUESTS" });
  });
});
