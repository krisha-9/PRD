import { Controller, Get } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { HealthService } from './health.service';

@ApiTags('Health & Observability')
@Controller({
  path: 'health',
  version: '1',
})
export class HealthController {
  constructor(private readonly healthService: HealthService) {}

  @Get()
  @ApiOperation({ summary: 'Get infrastructure health and service statuses' })
  @ApiResponse({ status: 200, description: 'All systems operational.' })
  @ApiResponse({ status: 503, description: 'Critical dependency offline.' })
  async check() {
    return this.healthService.checkHealth();
  }
}
