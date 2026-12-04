import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { HealthController } from '../src/modules/monitoring/health.controller';
import { DatabaseService } from '../src/shared/database/database.service';
import { ParametersService } from '../src/shared/parameters/parameters.service';
import { RedisService } from '../src/shared/redis/redis.service';
import { AllExceptionsFilter } from '../src/shared/filters/http-exception.filter';
import { RequestIdMiddleware } from '../src/shared/middleware/request-id.middleware';

async function build(db: boolean, redis: boolean, redisEnabled = 0) {
  const mod = await Test.createTestingModule({
    controllers: [HealthController],
    providers: [
      { provide: DatabaseService, useValue: { ping: async () => db } },
      { provide: RedisService, useValue: { ping: async () => redis } },
      { provide: ParametersService, useValue: { get: async () => ({ 'monitor.redisEnabled': redisEnabled }) } },
    ],
  }).compile();
  const app: INestApplication = mod.createNestApplication();
  const mw = new RequestIdMiddleware();
  app.use((req: any, res: any, next: any) => mw.use(req, res, next));
  app.useGlobalFilters(new AllExceptionsFilter());
  await app.init();
  return app;
}

describe('GET /health', () => {
  it('200 quand la base et Redis sont up', async () => {
    const app = await build(true, true, 1);
    const res = await request(app.getHttpServer()).get('/health').expect(200);
    expect(res.body).toMatchObject({ status: 'ok', checks: { database: 'up', redis: 'up' } });
    await app.close();
  });

  it('200 quand Redis est désactivé (monitor.redisEnabled=0)', async () => {
    const app = await build(true, false, 0);
    const res = await request(app.getHttpServer()).get('/health').expect(200);
    expect(res.body).toMatchObject({ status: 'ok', checks: { database: 'up', redis: 'disabled' } });
    await app.close();
  });

  it('503 quand Redis est activé mais indisponible', async () => {
    const app = await build(true, false, 1);
    const res = await request(app.getHttpServer()).get('/health').expect(503);
    expect(res.body).toMatchObject({ statusCode: 503, code: 'SERVICE_DEGRADED', details: [{ database: 'up', redis: 'down' }] });
    await app.close();
  });

  it("503 au format d'erreur homogène quand la base est down", async () => {
    const app = await build(false, true, 1);
    const res = await request(app.getHttpServer()).get('/health').expect(503);
    expect(res.body).toMatchObject({ statusCode: 503, code: 'SERVICE_DEGRADED' });
    expect(res.body.requestId).toBeDefined();
    expect(JSON.stringify(res.body)).not.toContain('stack');
    await app.close();
  });
});
