import { IsIn, IsInt, IsOptional, Max, Min } from 'class-validator';
import { SIMULATION_SCENARIOS, Scenario } from '../simulation.service';

export class StartSimulationDto {
  @IsOptional()
  @IsIn(SIMULATION_SCENARIOS)
  scenario?: Scenario;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(2_147_483_647)
  seed?: number;
}
