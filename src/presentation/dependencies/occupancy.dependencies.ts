import { OccupancyController } from "../routes/parking/occupancy.controller";
import { OccupancyService } from "../../application/services/parking/occupancy.service";
import { buildOccupancyRepository, buildProyectoRepository } from "./repositories.dependencies";

export const buildOccupancyController = () =>
  new OccupancyController(new OccupancyService(buildOccupancyRepository(), buildProyectoRepository()));
