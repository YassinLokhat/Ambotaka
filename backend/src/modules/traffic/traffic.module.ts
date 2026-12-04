import { Module } from '@nestjs/common';
import { InstallationGuard } from '../../shared/installation/installation.guard';
import { AdministrationModule } from '../administration/administration.module';
import { PrivacyModule } from '../privacy/privacy.module';
import { AggregationService } from './aggregation.service';
import { SimulationController } from './simulation/simulation.controller';
import { SimulationService } from './simulation/simulation.service';
import { TrafficController } from './traffic.controller';
import { TrafficService } from './traffic.service';

@Module({
  // La console d'exploitation réutilise le garde et le journal d'audit de l'administration.
  imports: [PrivacyModule, AdministrationModule],
  controllers: [TrafficController, SimulationController],
  providers: [TrafficService, AggregationService, SimulationService, InstallationGuard],
  exports: [AggregationService, SimulationService],
})
export class TrafficModule {}
