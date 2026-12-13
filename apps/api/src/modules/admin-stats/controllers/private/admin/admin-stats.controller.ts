import { Controller, Get } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AdminGroup } from '@/common/security/groups';
import type { AdminStatsResource } from '@/modules/admin-stats/contracts/resources';
import { AdminStatsService } from '@/modules/admin-stats/services/admin-stats.service';

/** Resumen del servicio para el super admin: solo lectura, por eso no lleva @Audit. */
@AdminGroup()
@ApiTags('admin / estadisticas')
@Controller()
export class AdminStatsController {
  constructor(private readonly adminStatsService: AdminStatsService) {}

  @Get('overview')
  overview(): Promise<AdminStatsResource> {
    return this.adminStatsService.overview();
  }
}
