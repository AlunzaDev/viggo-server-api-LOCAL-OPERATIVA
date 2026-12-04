import type { AdminHttpClient } from "../../domain/ports/admin/admin-http-client";

export const adminHttpClient: AdminHttpClient = { request: (url, init) => fetch(url, init) };
