import { Module } from '@nestjs/common';
import { AdminStatsController } from './controllers/private/admin/admin-stats.controller';
import { AdminStatsService } from './services/admin-stats.service';

@Module({
  controllers: [AdminStatsController],
  providers: [AdminStatsService],
})
export class AdminStatsModule {}
