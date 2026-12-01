import { Module } from '@nestjs/common';
import { InstallationGuard } from '../../shared/installation/installation.guard';
import { AdministrationModule } from '../administration/administration.module';
import { PrivacyModule } from '../privacy/privacy.module';
import { AggregationService } from './aggregation.service';
import { TrafficController } from './traffic.controller';
import { TrafficService } from './traffic.service';
import { SimulationService } from './simulation.service';
import { SimulationController } from './simulation.controller';

@Module({
  imports: [PrivacyModule, AdministrationModule],
  controllers: [TrafficController, SimulationController],
  providers: [TrafficService, AggregationService, SimulationService, InstallationGuard],
  exports: [AggregationService],
})
export class TrafficModule {}
