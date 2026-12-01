import { Body, Controller, Get, Post, Req, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AdminGuard, CurrentAdmin, RequirePermissions } from '../administration/admin.guard';
import { AdminPrincipal } from '../administration/admin-auth.service';
import { SimulationService } from './simulation.service';

@ApiTags('admin')
@Controller('admin/simulation')
@UseGuards(AdminGuard)
export class SimulationController {
  constructor(private readonly simulation: SimulationService) {}

  @Get()
  @RequirePermissions('admin.simulation.read')
  status() { return this.simulation.status(); }

  @Post('start')
  @RequirePermissions('admin.simulation.write')
  start(@CurrentAdmin() admin: AdminPrincipal, @Req() req: any, @Body() body: { scenario?: 'calme' | 'matin' | 'soir' | 'demo_recommandation'; seed?: number }) {
    return this.simulation.start(body.scenario ?? 'calme', body.seed ?? 261130, admin.username);
  }

  @Post('stop')
  @RequirePermissions('admin.simulation.write')
  stop() { return this.simulation.stop(); }
}
