import { Body, Controller, Get, HttpCode, Post, Req, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AdminGuard, CurrentAdmin, RequirePermissions } from '../administration/admin.guard';
import { AdminPrincipal } from '../administration/admin-auth.service';
import { AuditService } from '../administration/audit.service';
import { StartSimulationDto } from './dto/simulation.dto';
import { SimulationService } from './simulation.service';

@ApiTags('admin')
@Controller('admin/simulation')
@UseGuards(AdminGuard)
export class SimulationController {
  constructor(private readonly simulation: SimulationService, private readonly audit: AuditService) {}

  @Get()
  @RequirePermissions('admin.simulation.read')
  status() {
    return this.simulation.status();
  }

  @Post('start')
  @HttpCode(200)
  @RequirePermissions('admin.simulation.write')
  async start(@CurrentAdmin() admin: AdminPrincipal, @Req() req: { ip: string }, @Body() body: StartSimulationDto) {
    const result = await this.simulation.start(body.scenario ?? 'calme', body.seed ?? 261130, admin.username);
    await this.audit.log(
      { adminId: admin.adminId, username: admin.username, ip: req.ip },
      'SIMULATION_STARTED',
      'simulation_runs',
      { runId: result.activeRunId, scenario: body.scenario ?? 'calme', seed: body.seed ?? 261130 },
    );
    return result;
  }

  @Post('stop')
  @HttpCode(200)
  @RequirePermissions('admin.simulation.write')
  async stop(@CurrentAdmin() admin: AdminPrincipal, @Req() req: { ip: string }) {
    const runId = (await this.simulation.status()).activeRunId;
    const result = await this.simulation.stop();
    await this.audit.log(
      { adminId: admin.adminId, username: admin.username, ip: req.ip },
      'SIMULATION_STOPPED',
      'simulation_runs',
      { runId },
    );
    return result;
  }
}
