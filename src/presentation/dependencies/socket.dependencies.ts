import { DeviceSessionRegistry } from "../sockets/device-session-registry";
import { DeviceSocketService } from "../sockets/device-socket.service";
import { buildModuloService } from "./parking.dependencies";
import { buildTicketRepository } from "./repositories.dependencies";

export const buildDeviceSocketService = (): DeviceSocketService =>
  new DeviceSocketService(buildModuloService(), new DeviceSessionRegistry(), buildTicketRepository());
