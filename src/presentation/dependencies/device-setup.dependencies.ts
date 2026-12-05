import { DeviceSetupController } from "../routes/device-setup/device-setup.controller";
import { DeviceSetupService } from "../../application/services/device-setup/device-setup.service";
import { buildModuleRepository, buildProjectRepository } from "./repositories.dependencies";

export const buildDeviceSetupController = () =>
  new DeviceSetupController(new DeviceSetupService(buildProjectRepository(), buildModuleRepository()));
