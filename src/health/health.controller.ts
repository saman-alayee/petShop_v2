import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Public } from '../auth/decorators/auth.decorators';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';
import { serverError } from '../common/problems/problem';

@ApiTags('health')
@Controller('health')
export class HealthController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  @Public()
  @ApiOperation({
    summary: 'بررسی زنده بودن API',
    description:
      'برای بررسی پاسخ‌گویی فرایند API. بررسی اتصال به سرویس‌های وابسته در `GET /health/ready` انجام می‌شود.\n\nدسترسی عمومی.',
  })
  @Get('live')
  live() {
    return { status: 'ok' };
  }

  @Public()
  @ApiOperation({
    summary: 'بررسی آمادگی API',
    description:
      'برای health check قبل از هدایت ترافیک. پاسخ آماده زمانی برمی‌گردد که PostgreSQL و Redis در دسترس باشند.\n\nدسترسی عمومی.',
  })
  @Get('ready')
  async ready() {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      const redisOk = await this.redis.ping();
      if (!redisOk) {
        throw new Error('redis');
      }
      return { status: 'ready' };
    } catch {
      throw serverError('Dependencies unavailable.');
    }
  }
}
