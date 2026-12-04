import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { DatabaseService } from '../../shared/database/database.service';
import { ParametersService } from '../../shared/parameters/parameters.service';
import { RedisService } from '../../shared/redis/redis.service';

@ApiTags('monitoring')
@Controller('health')
export class HealthController {
  constructor(
    private readonly db: DatabaseService,
    private readonly redis: RedisService,
    private readonly params: ParametersService,
  ) {}

  @Get()
  async check() {
    const [database, redis] = await Promise.all([this.db.ping(), this.redis.ping()]);
    // Redis n'est requis que lorsqu'il est réellement utilisé (BullMQ, limiteurs distribués).
    // Tant que monitor.redisEnabled=0, son absence ne doit pas rendre l'API indisponible.
    let redisEnabled = false;
    if (database) {
      try { redisEnabled = (await this.params.get())['monitor.redisEnabled'] > 0; }
      catch { redisEnabled = false; }
    }
    const checks = {
      database: database ? 'up' : 'down',
      redis: redis ? 'up' : redisEnabled ? 'down' : 'disabled',
    };
    const ok = database && (!redisEnabled || redis);
    const result = {
      status: ok ? 'ok' : 'degraded',
      checks,
      time: new Date().toISOString(),
    };
    if (!ok) {
      throw new ServiceUnavailableException({
        code: 'SERVICE_DEGRADED',
        message: 'Un ou plusieurs services sont indisponibles.',
        details: [checks],
      });
    }
    return result;
  }
}
