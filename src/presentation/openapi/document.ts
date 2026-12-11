import { readFileSync } from "node:fs";
import path from "node:path";
import { OpenAPIRegistry, OpenApiGeneratorV31 } from "@asteasolutions/zod-to-openapi";
import { ApiErrorSchema, securitySchemes } from "./common";
import { rootDocs } from "../routes/root.openapi";
import { healthDocs } from "../routes/health/health.openapi";
import { authDocs } from "../routes/auth/auth.openapi";
import { localUserDocs } from "../routes/auth/local-user.openapi";
import { installationDocs } from "../routes/installation/installation.openapi";
import { deviceSetupDocs } from "../routes/device-setup/device-setup.openapi";
import { projectDocs } from "../routes/parking/project.openapi";
import { moduleDocs } from "../routes/parking/module.openapi";
import { pensionDocs } from "../routes/pension/pension.openapi";
import { pensionPassDocs } from "../routes/pension/pension-pass.openapi";
import { ticketDocs } from "../routes/parking/ticket.openapi";
import { parkingRateDocs } from "../routes/parking/parking-rate.openapi";
import { occupancyDocs } from "../routes/parking/occupancy.openapi";
import { pensionMoveDocs } from "../routes/pension/pension-move.openapi";
import { cashRegisterDocs } from "../routes/cash-register/cash-register.openapi";
import { configDocs } from "../routes/config/config.openapi";
import { paymentHistoryDocs } from "../routes/payments/payment-history.openapi";
import { cashTicketPaymentDocs } from "../routes/payments/cash-ticket-payment.openapi";
import { syncDocs } from "../routes/sync/sync.openapi";
import { localReportsDocs } from "../routes/local-reports/local-reports.openapi";
import { operationalLogsDocs } from "../routes/operational-logs/operational-logs.openapi";
import { monthlyFlushDocs } from "../routes/monthly-flush/monthly-flush.openapi";
import { systemDocs } from "../routes/system/system.openapi";

export type ApiDocs = (registry: OpenAPIRegistry) => void;
const MODULE_DOCS: ApiDocs[] = [
  rootDocs,
  healthDocs,
  systemDocs,
  authDocs,
  localUserDocs,
  installationDocs,
  deviceSetupDocs,
  projectDocs,
  moduleDocs,
  pensionDocs,
  pensionPassDocs,
  ticketDocs,
  parkingRateDocs,
  occupancyDocs,
  pensionMoveDocs,
  cashRegisterDocs,
  configDocs,
  paymentHistoryDocs,
  cashTicketPaymentDocs,
  syncDocs,
  localReportsDocs,
  operationalLogsDocs,
  monthlyFlushDocs,
];

export const buildOpenApiDocument = (modules: ApiDocs[] = MODULE_DOCS) => {
  const registry = new OpenAPIRegistry();
  for (const [name, scheme] of Object.entries(securitySchemes)) registry.registerComponent("securitySchemes", name, scheme);
  registry.register("ApiError", ApiErrorSchema);
  for (const register of modules) register(registry);
  const { version } = JSON.parse(readFileSync(path.join(__dirname, "../../../package.json"), "utf8")) as { version: string };
  return new OpenApiGeneratorV31(registry.definitions).generateDocument({
    openapi: "3.1.0",
    info: { title: "VIGGO OPERATIVO API", version, description: "Contrato HTTP del servidor local de VIGGO. Los errores JSON usan ApiError." },
    servers: [{ url: "/" }],
  });
};
let cached: ReturnType<typeof buildOpenApiDocument> | undefined;
export const openApiDocument = () => (cached ??= buildOpenApiDocument());
