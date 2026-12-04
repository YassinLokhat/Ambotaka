import { Body, Controller, Post, Req, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { InstallationGuard, InstallationId } from '../../shared/installation/installation.guard';
import { CreateFeedbackDto } from './dto/feedback.dto';
import { FeedbackService } from './feedback.service';

@ApiTags('feedback')
@Controller()
export class FeedbackController {
  constructor(private readonly service: FeedbackService) {}

  /** RM-66.1 : endpoint dédié, sans compte utilisateur. */
  @Post('feedback')
  @UseGuards(InstallationGuard)
  create(@InstallationId() installationId: string, @Req() req: any, @Body() dto: CreateFeedbackDto) {
    return this.service.create(installationId, req.ip, dto);
  }
}
