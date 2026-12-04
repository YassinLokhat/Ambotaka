import { INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'crypto';
import configuration from '../src/shared/config/configuration';
import { DatabaseModule } from '../src/shared/database/database.module';
import { DatabaseService } from '../src/shared/database/database.service';
import { ParametersModule } from '../src/shared/parameters/parameters.module';
import { ParametersService } from '../src/shared/parameters/parameters.service';
import { HistoricalProfilesService } from '../src/modules/profiles/historical-profiles.service';
import { ProfilesModule } from '../src/modules/profiles/profiles.module';

const d = process.env.DATABASE_URL ? describe : describe.skip;

d('Profils historiques (PostgreSQL/PostGIS)', () => {
  let app: INestApplication;
  let db: DatabaseService;
  let params: ParametersService;
  let service: HistoricalProfilesService;
  let segmentId: string;

  async function seedWindows(opts: {
    days: number[]; perDay?: number; speeds?: number[]; simulated?: boolean;
  }): Promise<void> {
    const perDay = opts.perDay ?? 4;
    for (const day of opts.days) {
      for (let i = 0; i < perDay; i++) {
        const speed = opts.speeds?.[i % opts.speeds.length] ?? 10;
        await db.query(
          `INSERT INTO traffic_statistics
             (segment_id, direction, window_start, window_end, mean_speed_kph, median_speed_kph,
              sample_count, contributor_count, confidence, state, source, simulated, valid_until)
           VALUES ($1, 1,
             date_trunc('day', now() - make_interval(days => $2)) + interval '7 hours' + make_interval(mins => $3),
             date_trunc('day', now() - make_interval(days => $2)) + interval '7 hours' + make_interval(mins => $3 + 5),
             $4, $4, 6, 3, 0.8, 'RALENTI', 'CROWDSOURCED_GPS', $5, now() + interval '1 hour')`,
          [segmentId, day, i * 5, speed, opts.simulated ?? false]);
      }
    }
  }

  beforeAll(async () => {
    const mod = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({ isGlobal: true, load: [configuration] }),
        DatabaseModule, ParametersModule, ProfilesModule,
      ],
    }).compile();
    app = mod.createNestApplication();
    await app.init();
    db = app.get(DatabaseService);
    params = app.get(ParametersService);
    service = app.get(HistoricalProfilesService);
  });

  beforeEach(async () => {
    await db.query('TRUNCATE profile_recompute_runs, historical_profiles, traffic_statistics, road_segments CASCADE');
    segmentId = (await db.query(
      `INSERT INTO road_segments (external_id, name, length_m, geom, free_flow_kph)
       VALUES ($1, 'Tronçon profil', 150,
         ST_GeomFromText('LINESTRING(47.52 -18.92, 47.52 -18.919)', 4326), 50)
       RETURNING id`, [`p-${randomUUID()}`])).rows[0].id;
    await db.query("UPDATE system_parameters SET value='1' WHERE key='profiles.enabled'");
    params.invalidate();
  });

  afterAll(async () => {
    await db.query("UPDATE system_parameters SET value='1' WHERE key='profiles.enabled'");
    await app.close();
  });

  it('calcule la médiane des durées observées (RM-27) et la confiance de dispersion', async () => {
    // 16 fenêtres, 4 jours, vitesses 10 à 40 km/h : durée médiane 22,5 s pour 150 m.
    await seedWindows({ days: [7, 14, 21, 28], perDay: 4, speeds: [10, 20, 30, 40] });
    const res = await service.recompute();
    expect(res.profilesWritten).toBe(1);
    const row = (await db.query('SELECT * FROM historical_profiles')).rows[0];
    expect(row.sample_count).toBe(16);
    expect(row.observation_count).toBe(96);
    expect(row.distinct_days).toBe(4);
    expect(row.typical_duration_seconds).toBeCloseTo(22.5, 1);
    expect(row.typical_speed_kph).toBeCloseTo(24, 1);
    expect(row.confidence).toBeLessThan(0.6); // forte dispersion : profil stocké mais inexploitable
    expect((await service.status()).usable).toBe(0);
  });

  it('ne retient que les fenêtres réelles et calcule un profil exploitable (RM-25/29)', async () => {
    await seedWindows({ days: [7, 14, 21], perDay: 4, speeds: [10] });
    const res = await service.recompute();
    expect(res.profilesWritten).toBe(1);
    const row = (await db.query('SELECT * FROM historical_profiles')).rows[0];
    expect(row.sample_count).toBe(12);
    expect(row.distinct_days).toBe(3);
    expect(row.confidence).toBeGreaterThanOrEqual(0.6);
    expect(row.typical_duration_seconds).toBeCloseTo(54, 1);
    const status = await service.status();
    expect(status).toMatchObject({ total: 1, usable: 1, coverageSegments: 1 });
    expect(status.lastRun).toMatchObject({ status: 'OK', profilesWritten: 1, windowDays: 30 });
  });

  it('exclut totalement les agrégats simulés (provenance)', async () => {
    await seedWindows({ days: [7, 14, 21], perDay: 4, speeds: [10], simulated: true });
    const res = await service.recompute();
    expect(res.profilesWritten).toBe(0);
    expect((await db.query('SELECT count(*)::int n FROM historical_profiles')).rows[0].n).toBe(0);
  });

  it('écarte un profil concentré sur un seul jour (confiance < 0,6)', async () => {
    await seedWindows({ days: [7], perDay: 10, speeds: [10] });
    const res = await service.recompute();
    expect(res.profilesWritten).toBe(1);
    const row = (await db.query('SELECT confidence FROM historical_profiles')).rows[0];
    expect(row.confidence).toBeLessThan(0.6);
    expect((await service.status()).usable).toBe(0);
  });

  it('supprime les profils qui ne sont plus alimentés par la fenêtre glissante', async () => {
    await seedWindows({ days: [7, 14, 21], perDay: 4, speeds: [10] });
    await service.recompute();
    expect((await db.query('SELECT count(*)::int n FROM historical_profiles')).rows[0].n).toBe(1);
    await db.query('DELETE FROM traffic_statistics');
    const res = await service.recompute();
    expect(res.profilesWritten).toBe(0);
    expect((await db.query('SELECT count(*)::int n FROM historical_profiles')).rows[0].n).toBe(0);
  });

  it('refuse le recalcul quand les profils sont désactivés', async () => {
    await db.query("UPDATE system_parameters SET value='0' WHERE key='profiles.enabled'");
    params.invalidate();
    await expect(service.recompute()).rejects.toMatchObject({ response: { code: 'PROFILES_DISABLED' } });
  });
});
