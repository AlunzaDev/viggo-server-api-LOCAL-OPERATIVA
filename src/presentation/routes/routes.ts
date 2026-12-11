import { Router } from "express";
import { docsRoutes } from "../openapi/docs.routes";
import { ParkingRateRoutes } from "./parking/parking-rate.routes";
import { AuthRoutes } from "./auth/auth.routes";
import { LocalUserRoutes } from "./auth/local-user.routes";
import { CashRegisterRoutes } from "./cash-register/cash-register.routes";
import { ConfigRoutes } from "./config/config.routes";
import { ModuleRoutes } from "./parking/module.routes";
import { ProjectRoutes } from "./parking/project.routes";
import { TicketRoutes } from "./parking/ticket.routes";
import { CashTicketPaymentRoutes } from "./payments/cash-ticket-payment.routes";
import { InstallationRoutes } from "./installation/installation.routes";
import { TicketPaymentRoutes } from "./payments/ticket-payment.routes";
import { PensionMoveRoutes } from "./pension/pension-move.routes";
import { PensionPassRoutes } from "./pension/pension-pass.routes";
import { PensionRoutes } from "./pension/pension.routes";
import { SyncRoutes } from "./sync/sync.routes";
import { LocalReportsRoutes } from "./local-reports/local-reports.routes";
import { OperationalLogsRoutes } from "./operational-logs/operational-logs.routes";
import { MonthlyFlushRoutes } from "./monthly-flush/monthly-flush.routes";
import { buildLocalProjectScopeMiddleware } from "../dependencies/installation.dependencies";
import { HealthRoutes } from "./health/health.routes";
import { DeviceSetupRoutes } from "./device-setup/device-setup.routes";
import { OccupancyRoutes } from "./parking/occupancy.routes";
import { SystemRoutes } from "./system/system.routes";

export class AppRoutes {
  static get routes(): Router {
    const router = Router();

    router.get("/api/ping", (_req, res) => {
      res.status(200).json({
        service: "viggo-operativo",
        status: "ok",
        message: "pong",
      });
    });

    router.use("/api", docsRoutes());
    router.use("/api/health", HealthRoutes.routes);
    router.use("/api/system", SystemRoutes.routes);

    // Identidad local de usuarios previamente sincronizados desde ADMINISTRATIVO.
    router.use("/api/auth", AuthRoutes.routes);
    router.use("/api/usuarios", LocalUserRoutes.routes);
    router.use("/api/installation", InstallationRoutes.routes);

    const requireLocalProject = buildLocalProjectScopeMiddleware().requireLinkedProject;

    router.use("/api/device-setup", requireLocalProject, DeviceSetupRoutes.routes);

    // Proyecciones administrativas de solo lectura + runtime local de dispositivos.
    router.use("/api/proyectos", requireLocalProject, ProjectRoutes.routes);
    router.use("/api/modulos", requireLocalProject, ModuleRoutes.routes);
    router.use("/api/pensiones", requireLocalProject, PensionRoutes.routes);
    router.use("/api/pension-pass", requireLocalProject, PensionPassRoutes.routes);

    // Dominio operativo local.
    router.use("/api/tickets", requireLocalProject, TicketRoutes.routes);
    router.use("/api/tarifa", requireLocalProject, ParkingRateRoutes.routes);
    router.use("/api/ocupacion", requireLocalProject, OccupancyRoutes.routes);
    router.use("/api/pension-moves", requireLocalProject, PensionMoveRoutes.routes);
    router.use("/api/cash-register", requireLocalProject, CashRegisterRoutes.routes);
    router.use("/api/config", ConfigRoutes.routes);
    router.use("/api/payments", requireLocalProject, TicketPaymentRoutes.routes);
    router.use("/api/cash-payments", requireLocalProject, CashTicketPaymentRoutes.routes);
    router.use("/api/sync", SyncRoutes.routes);
    router.use("/api/local-reports", requireLocalProject, LocalReportsRoutes.routes);
    router.use("/api/operational-logs", requireLocalProject, OperationalLogsRoutes.routes);
    router.use("/api/monthly-flush", requireLocalProject, MonthlyFlushRoutes.routes);

    return router;
  }
}
