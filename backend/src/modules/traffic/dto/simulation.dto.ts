import { IsIn, IsInt, IsNumber, IsOptional, Max, Min } from 'class-validator';
import { SIMULATION_SCENARIOS, SimulationScenario } from '../simulation/simulation-logic';

export class StartSimulationDto {
  @IsOptional() @IsIn(SIMULATION_SCENARIOS)
  scenario?: SimulationScenario;

  /** Graine reproductible ; par défaut tirée au hasard et conservée dans le run. */
  @IsOptional() @IsInt() @Min(1) @Max(2147483646)
  seed?: number;

  @IsOptional() @IsInt() @Min(10) @Max(3600)
  tickSeconds?: number;

  @IsOptional() @IsInt() @Min(50) @Max(10000)
  maxSegments?: number;

  @IsOptional() @IsNumber() @Min(1) @Max(120)
  validityMinutes?: number;
}
