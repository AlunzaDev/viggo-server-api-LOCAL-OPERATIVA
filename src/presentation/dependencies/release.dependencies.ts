import { DesiredReleaseScheduler } from "../../application/services/release/desired-release.scheduler";
import { DesiredReleaseService } from "../../application/services/release/desired-release.service";
import { adminHttpClient } from "../../infrastructure/admin/admin-http-client";

// One instance: the scheduler fills it and the device sockets read it.
export const desiredReleaseService = new DesiredReleaseService(adminHttpClient);

export const buildDesiredReleaseScheduler = () => new DesiredReleaseScheduler(desiredReleaseService);
