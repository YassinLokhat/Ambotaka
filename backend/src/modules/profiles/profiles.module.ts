import { Module } from '@nestjs/common';
import { HistoricalProfilesService } from './historical-profiles.service';

@Module({
  providers: [HistoricalProfilesService],
  exports: [HistoricalProfilesService],
})
export class ProfilesModule {}
