import { Body, Controller, Get, HttpCode, Post, Req, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AdminGuard, CurrentAdmin, RequirePermissions } from '../../administration/admin.guard';
import type { AdminPrincipal } from '../../administration/admin-auth.service';
import { StartSimulationDto } from '../dto/simulation.dto';
import { SimulationService } from './simulation.service';

/** Console d'exploitation : démarrer, arrêter et inspecter la simulation de démonstration. */
@ApiTags('admin')
@Controller('admin/simulation')
@UseGuards(AdminGuard)
export class SimulationController {
  constructor(private readonly simulation: SimulationService) {}

  @Get()
  @RequirePermissions('admin.simulation.read')
  status() {
    return this.simulation.status();
  }

  @Get('segments')
  @RequirePermissions('admin.simulation.read')
  segments() {
    return this.simulation.previewSegments();
  }

  @Post('start')
  @HttpCode(200)
  @RequirePermissions('admin.simulation.write')
  start(@CurrentAdmin() admin: AdminPrincipal, @Req() req: any, @Body() dto: StartSimulationDto) {
    return this.simulation.start(admin, req.ip, dto);
  }

  @Post('stop')
  @HttpCode(200)
  @RequirePermissions('admin.simulation.write')
  stop(@CurrentAdmin() admin: AdminPrincipal, @Req() req: any) {
    return this.simulation.stop(admin, req.ip);
  }

  @Post('reset')
  @HttpCode(200)
  @RequirePermissions('admin.simulation.write')
  reset(@CurrentAdmin() admin: AdminPrincipal, @Req() req: any) {
    return this.simulation.reset(admin, req.ip);
  }

  /** Force un tick immédiat sans attendre l'intervalle configuré. */
  @Post('tick')
  @HttpCode(200)
  @RequirePermissions('admin.simulation.write')
  tick() {
    return this.simulation.tickNow();
  }
}
