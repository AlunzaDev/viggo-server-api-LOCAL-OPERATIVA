import { DeviceSessionRegistry } from "../sockets/device-session-registry";
import { DeviceSocketService } from "../sockets/device-socket.service";
import { buildModuleService } from "./parking.dependencies";
import { buildTicketRepository } from "./repositories.dependencies";
import { desiredReleaseService } from "./release.dependencies";

export const buildDeviceSocketService = (): DeviceSocketService =>
  new DeviceSocketService(buildModuleService(), new DeviceSessionRegistry(), buildTicketRepository(), desiredReleaseService);
