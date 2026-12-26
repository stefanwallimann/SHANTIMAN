import { Module } from '@nestjs/common';

import { StudioDashboardController } from './studio-dashboard.controller.js';
import { StudioDashboardService } from './studio-dashboard.service.js';

@Module({
  controllers: [StudioDashboardController],
  providers: [StudioDashboardService],
})
export class StudioDashboardModule {}
