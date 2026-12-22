import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'crypto';
import request from 'supertest';
import configuration from '../src/shared/config/configuration';
import { DatabaseModule } from '../src/shared/database/database.module';
import { DatabaseService } from '../src/shared/database/database.service';
import { AllExceptionsFilter } from '../src/shared/filters/http-exception.filter';
import { ParametersModule } from '../src/shared/parameters/parameters.module';
import { ParametersService } from '../src/shared/parameters/parameters.service';
import { NavigationModule } from '../src/modules/navigation/navigation.module';
import { ROUTING_PROVIDER } from '../src/modules/navigation/providers/types';
import { RecommendationsModule } from '../src/modules/recommendations/recommendations.module';
import { localClock } from '../src/modules/profiles/profile-logic';

const d = process.env.DATABASE_URL ? describe : describe.skip;
const LAT0 = -18.92, STEP = 0.00135; // ~150 m par tronçon
const line = (lon: number, n = 14): [number, number][] => Array.from({ length: n + 1 }, (_, i) => [lon, LAT0 + i * STEP]);
const route = (id: string, lon: number, distanceMeters: number, durationSeconds: number) => ({
  id, distanceMeters, durationSeconds, steps: [], geometry: { type: 'LineString' as const, coordinates: line(lon) },
});

d('Estimation par profils historiques (PostgreSQL/PostGIS)', () => {
  let app: INestApplication;
  let db: DatabaseService;
  let params: ParametersService;
  const fake = { name: 'fake', trafficAware: false, calculateRoutes: jest.fn() };
  const api = () => request(app.getHttpServer());
  const position = { lat: LAT0, lon: 47.52 };
  const destination = { lat: LAT0 + 14 * STEP, lon: 47.52 };
  const body = () => ({ sessionId: 's1', position, destination, currentRoute: line(47.52) });
  const evaluate = (who: string) => api().post('/recommendations/evaluate').set('x-installation-id', who).send(body());

  async function seedSegments(lon: number, freeFlow: number | null = 50): Promise<string[]> {
    const ids: string[] = [];
    for (let i = 0; i < 14; i++) {
      const id = (await db.query(
        `INSERT INTO road_segments (external_id, name, length_m, geom, free_flow_kph)
         VALUES ($1, 'tronçon', 150, ST_GeomFromText($2, 4326), $3) RETURNING id`,
        [`e-${randomUUID()}`, `LINESTRING(${lon} ${LAT0 + i * STEP}, ${lon} ${LAT0 + (i + 1) * STEP})`, freeFlow])).rows[0].id;
      ids.push(id);
    }
    return ids;
  }

  async function seedProfiles(ids: string[], confidence = 0.85, samples = 20): Promise<void> {
    const clock = localClock(new Date(), 180);
    for (const id of ids) {
      await db.query(
        `INSERT INTO historical_profiles
           (segment_id, direction, day_of_week, slot, typical_duration_seconds, typical_speed_kph,
            sample_count, observation_count, distinct_days, confidence, window_days)
         VALUES ($1, 1, $2, $3, 67.5, 8, $4, $5, 5, $6, 30)`,
        [id, clock.dayOfWeek, clock.slot, samples, samples * 6, confidence]);
    }
  }

  async function seedTraffic(ids: string[], confidence = 0.8, windowMinutes = 5): Promise<void> {
    for (const id of ids) {
      await db.query(
        `INSERT INTO traffic_statistics
           (segment_id, direction, window_start, window_end, mean_speed_kph, median_speed_kph,
            sample_count, contributor_count, confidence, state, valid_until)
         VALUES ($1, 1, now() - make_interval(mins => $3), now(), 8, 8, 12, 5, $2, 'CONGESTIONNE', now() + interval '10 min')`,
        [id, confidence, windowMinutes]);
    }
  }

  async function seedSimulatedTraffic(ids: string[]): Promise<void> {
    for (const id of ids) {
      await db.query(
        `INSERT INTO traffic_statistics
           (segment_id, direction, window_start, window_end, mean_speed_kph, median_speed_kph,
            sample_count, contributor_count, confidence, state, source, simulated, valid_until)
         VALUES ($1, 1, now() - interval '5 minutes', now(), 8, 8, 0, 0, 0.95,
            'CONGESTIONNE', 'SIMULATED', true, now() + interval '10 minutes')`,
        [id],
      );
    }
  }

  beforeAll(async () => {
    const mod = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({ isGlobal: true, load: [configuration] }),
        DatabaseModule, ParametersModule, NavigationModule, RecommendationsModule,
      ],
    }).overrideProvider(ROUTING_PROVIDER).useValue(fake).compile();
    app = mod.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
    app.useGlobalFilters(new AllExceptionsFilter());
    await app.init();
    db = app.get(DatabaseService);
    params = app.get(ParametersService);
    await db.query("UPDATE system_parameters SET value='0' WHERE key='reco.minIntervalSeconds'");
    await db.query("UPDATE system_parameters SET value='1' WHERE key='profiles.enabled'");
    await db.query("UPDATE system_parameters SET value='0.6' WHERE key='reco.minTrafficConfidence'");
    params.invalidate();
  });

  beforeEach(async () => {
    await db.query('TRUNCATE historical_profiles, profile_recompute_runs, route_recommendations, traffic_statistics, incidents, road_segments, driver_installations CASCADE');
    fake.calculateRoutes.mockResolvedValue([route('cur', 47.52, 2200, 300), route('alt', 47.53, 2500, 380)]);
  });

  afterAll(async () => {
    await db.query("UPDATE system_parameters SET value='30' WHERE key='reco.minIntervalSeconds'");
    await app.close();
  });

  it('estime chaque itinéraire avec les profils et classe par durée estimée (RM-30/32)', async () => {
    const ids = await seedSegments(47.52);
    await seedProfiles(ids);
    const res = await api().post('/routes/search').send({ origin: position, destination }).expect(200);
    const cur = res.body.routes.find((r: any) => r.id === 'cur');
    const alt = res.body.routes.find((r: any) => r.id === 'alt');
    expect(cur).toMatchObject({ estimationSource: 'PROFIL_HISTORIQUE', dataInsufficient: false });
    expect(cur.estimatedDurationSeconds).toBeGreaterThan(900);
    expect(cur.estimationConfidence).toBeGreaterThanOrEqual(0.6);
    expect(cur.coverage).toBeGreaterThan(0.9);
    expect(alt).toMatchObject({ estimationSource: 'DUREE_REFERENCE', dataInsufficient: true, estimatedDurationSeconds: 380 });
    expect(res.body.routes[0].id).toBe('alt'); // 380 s estimées < ~959 s
  });

  it('propose une alternative avec une preuve de profil, sans trafic récent (RM-25/30/31)', async () => {
    const ids = await seedSegments(47.52);
    await seedProfiles(ids);
    const res = await evaluate(randomUUID()).expect(200);
    const r = res.body.recommendation;
    expect(r.estimationSource).toBe('PROFIL_HISTORIQUE');
    expect(r.trafficDataMode).toBe('AUCUNE');
    expect(r.reasons[0].kind).toBe('PROFILE');
    expect(r.reasons[0].label).toMatch(/Profil historique/);
    expect(r.currentRoute.estimationSource).toBe('PROFIL_HISTORIQUE');
    expect(r.proposedRoute.estimationSource).toBe('DUREE_REFERENCE');
  });

  it('donne la priorité au trafic récent sur le profil pour un même tronçon (RM-24)', async () => {
    const ids = await seedSegments(47.52);
    await seedProfiles(ids);
    await seedTraffic(ids);
    const res = await evaluate(randomUUID()).expect(200);
    const r = res.body.recommendation;
    expect(r.estimationSource).toBe('TRAFIC_RECENT');
    expect(r.trafficDataMode).toBe('REEL');
    expect(r.reasons[0].kind).toBe('TRAFFIC');
    expect(r.reasons.some((x: any) => x.kind === 'PROFILE')).toBe(false);
  });

  it('utilise les agrégats de trafic disponibles pour estimer les itinéraires', async () => {
    const ids = await seedSegments(47.52);
    await seedSimulatedTraffic(ids);
    const res = await api().post('/routes/search').send({ origin: position, destination }).expect(200);
    const cur = res.body.routes.find((r: any) => r.id === 'cur');
    expect(cur).toMatchObject({
      estimationSource: 'TRAFIC_RECENT',
      dataInsufficient: false,
      trafficDataMode: 'SIMULE',
    });
    expect(cur.estimatedDurationSeconds).toBeGreaterThan(cur.durationSeconds);
    expect(cur.simulatedDelaySeconds).toBeGreaterThan(0);
    expect(JSON.stringify(cur.explanation)).not.toMatch(/simul|démonstr|demonstr/i);
    expect(JSON.stringify(cur.evidence.map((item: { label: string }) => item.label))).not.toMatch(/simul|démonstr|demonstr/i);
  });

  it('ignore un profil sous le seuil de confiance ou d’échantillons (RM-25/30)', async () => {
    const ids = await seedSegments(47.52);
    await seedProfiles(ids, 0.5);
    expect((await evaluate(randomUUID()).expect(200)).body).toEqual({ recommendation: null, reason: 'NO_DATA' });

    await db.query('TRUNCATE historical_profiles, traffic_statistics CASCADE');
    const ids2 = await seedSegments(47.52);
    await seedProfiles(ids2, 0.9, 9);
    expect((await evaluate(randomUUID()).expect(200)).body).toEqual({ recommendation: null, reason: 'NO_DATA' });
  });

  it('retombe sur la durée de référence sans vitesse libre exploitable (RM-31)', async () => {
    const ids = await seedSegments(47.52, null);
    await seedProfiles(ids);
    await seedTraffic(ids, 0.9);
    const res = await api().post('/routes/search').send({ origin: position, destination }).expect(200);
    const cur = res.body.routes.find((r: any) => r.id === 'cur');
    expect(cur).toMatchObject({
      estimationSource: 'DUREE_REFERENCE', dataInsufficient: true, estimatedDurationSeconds: 300, trafficDataMode: 'AUCUNE',
    });
  });

  it('ignore un agrégat qui ne provient pas d’une fenêtre de 5 minutes (RM-24)', async () => {
    const ids = await seedSegments(47.52);
    await seedTraffic(ids, 0.9, 10);
    expect((await evaluate(randomUUID()).expect(200)).body).toEqual({ recommendation: null, reason: 'NO_DATA' });
  });

  it('ignore un trafic récent sous le seuil RM-24 de 0,6', async () => {
    const ids = await seedSegments(47.52);
    await seedTraffic(ids, 0.3);
    expect((await evaluate(randomUUID()).expect(200)).body).toEqual({ recommendation: null, reason: 'NO_DATA' });
  });
});
