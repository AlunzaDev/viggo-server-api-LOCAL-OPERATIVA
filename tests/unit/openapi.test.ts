import { describe, expect, it } from "vitest";
import { buildOpenApiDocument } from "../../src/presentation/openapi/document";
import { coverageReport } from "../../src/presentation/openapi/coverage";
import { AppRoutes } from "../../src/presentation/routes/routes";
import { routeInventory } from "../../src/presentation/routes/route-inventory";

describe("contrato OpenAPI", () => {
  it("genera un documento OpenAPI 3.1 con el error común", () => {
    const document = buildOpenApiDocument();
    expect(document.openapi).toBe("3.1.0");
    expect(document.components?.schemas?.ApiError).toBeDefined();
  });

  it("documenta cada ruta del router con su acceso real", () => {
    const report = coverageReport(buildOpenApiDocument(), routeInventory(AppRoutes.routes));
    expect(report).toEqual({ undocumented: [], accessMismatch: [], documentedNotInRouter: [] });
  });
});
