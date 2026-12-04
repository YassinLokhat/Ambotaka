import {
  ConflictException, ForbiddenException, Injectable, Logger, OnModuleDestroy, OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DatabaseService } from '../../shared/database/database.service';
import { ParametersService } from '../../shared/parameters/parameters.service';
import { localClock, PROFILE_SLOTS, ProfileSlot, profileConfidence } from './profile-logic';

type AggregateRow = {
  segment_id: string;
  direction: number;
  day_of_week: number;
  slot_index: number;
  length_m: number;
  windows: number;
  distinct_days: number;
  observations: number;
  median_duration: number;
  p25_duration: number;
  p75_duration: number;
};

type ProfileRow = {
  segment_id: string;
  direction: number;
  day_of_week: number;
  slot: ProfileSlot;
  typical_duration_seconds: number;
  typical_speed_kph: number;
  sample_count: number;
  observation_count: number;
  distinct_days: number;
  confidence: number;
};

export interface ProfileRecomputeResult {
  runId: string;
  profilesWritten: number;
  windowDays: number;
  startedAt: string;
  finishedAt: string;
}

const LOCK_KEY = 'roadpulse.historical_profiles';
const CHUNK = 500;

const AGGREGATE_SQL = `
WITH durations AS (
  SELECT t.segment_id, t.direction,
         -- Le décalage fixe est appliqué puis lu en UTC : le fuseau de session PostgreSQL ne doit pas influencer le découpage.
         EXTRACT(ISODOW FROM (t.window_start + make_interval(mins => $1)) AT TIME ZONE 'UTC')::int AS day_of_week,
         floor(EXTRACT(HOUR FROM (t.window_start + make_interval(mins => $1)) AT TIME ZONE 'UTC') / 2)::int AS slot_index,
         ((t.window_start + make_interval(mins => $1)) AT TIME ZONE 'UTC')::date AS local_date,
         t.sample_count,
         s.length_m / (GREATEST(t.mean_speed_kph, 3) / 3.6) AS duration_s,
         s.length_m
  FROM traffic_statistics t
  JOIN road_segments s ON s.id = t.segment_id
  WHERE t.simulated = false
    AND t.window_start >= now() - make_interval(days => $2)
    AND t.window_end <= now()
    AND t.sample_count > 0
    AND t.mean_speed_kph > 0
    AND s.length_m > 0
), agg AS (
  SELECT segment_id, direction, day_of_week, slot_index,
         max(length_m)::float8 AS length_m,
         count(*)::int AS windows,
         count(DISTINCT local_date)::int AS distinct_days,
         sum(sample_count)::int AS observations,
         percentile_cont(0.5) WITHIN GROUP (ORDER BY duration_s)::float8 AS median_duration,
         percentile_cont(0.25) WITHIN GROUP (ORDER BY duration_s)::float8 AS p25_duration,
         percentile_cont(0.75) WITHIN GROUP (ORDER BY duration_s)::float8 AS p75_duration
  FROM durations
  GROUP BY segment_id, direction, day_of_week, slot_index
  HAVING count(*) >= $3
)
SELECT * FROM agg`;

const UPSERT_SQL = `
INSERT INTO historical_profiles
  (segment_id, direction, day_of_week, slot, typical_duration_seconds, typical_speed_kph,
   sample_count, observation_count, distinct_days, confidence, window_days)
SELECT * FROM UNNEST(
  $1::uuid[], $2::smallint[], $3::smallint[], $4::text[], $5::float8[], $6::float8[],
  $7::int[], $8::int[], $9::int[], $10::float8[], $11::int[]
)
ON CONFLICT (segment_id, direction, day_of_week, slot) DO UPDATE SET
  typical_duration_seconds = EXCLUDED.typical_duration_seconds,
  typical_speed_kph = EXCLUDED.typical_speed_kph,
  sample_count = EXCLUDED.sample_count,
  observation_count = EXCLUDED.observation_count,
  distinct_days = EXCLUDED.distinct_days,
  confidence = EXCLUDED.confidence,
  computed_at = now(),
  window_days = EXCLUDED.window_days`;

/** Recalcul quotidien des profils historiques (RM-26 à RM-30). */
@Injectable()
export class HistoricalProfilesService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger('HistoricalProfiles');
  private timer?: NodeJS.Timeout;

  constructor(
    private readonly db: DatabaseService,
    private readonly params: ParametersService,
    private readonly config: ConfigService,
  ) {}

  onModuleInit() {
    // Pas de minuteur dans les tests : le recalcul est déclenché explicitement.
    if (this.config.get<string>('nodeEnv') === 'test') return;
    this.timer = setInterval(() => this.scheduledRecompute().catch((e) => {
      this.logger.error(`Recalcul planifié impossible : ${(e as Error).message}`);
    }), 15 * 60_000);
    this.timer.unref();
  }

  onModuleDestroy() { if (this.timer) clearInterval(this.timer); }

  /** Recalcule les profils à partir des 30 derniers jours d'agrégats réels. */
  async recompute(): Promise<ProfileRecomputeResult> {
    const p = await this.params.get();
    if (p['profiles.enabled'] !== 1) {
      throw new ForbiddenException({
        code: 'PROFILES_DISABLED',
        message: 'Le calcul des profils historiques est désactivé (profiles.enabled=0).',
      });
    }
    const windowDays = clampInt(p['profiles.windowDays'], 1, 365);
    const minSamples = clampInt(p['profiles.minSamples'], 1, 10_000);
    const offset = clampInt(p['profiles.utcOffsetMinutes'], -720, 840);

    const client = await this.db.pool.connect();
    let runId: string | null = null;
    try {
      const lock = await client.query('SELECT pg_try_advisory_lock(hashtext($1)) AS ok', [LOCK_KEY]);
      if (!lock.rows[0].ok) {
        throw new ConflictException({
          code: 'PROFILE_RECOMPUTE_IN_PROGRESS',
          message: 'Un recalcul des profils historiques est déjà en cours.',
        });
      }

      const run = await client.query(
        `INSERT INTO profile_recompute_runs (status, window_days) VALUES ('RUNNING', $1)
         RETURNING id, started_at`, [windowDays]);
      runId = run.rows[0].id;
      const startedAt: Date = run.rows[0].started_at;

      await client.query('BEGIN');
      const { rows } = await client.query<AggregateRow>(AGGREGATE_SQL, [offset, windowDays, minSamples]);
      const profiles = rows.flatMap((r) => toProfile(r, p));
      let written = 0;
      for (let i = 0; i < profiles.length; i += CHUNK) {
        const chunk = profiles.slice(i, i + CHUNK);
        const res = await client.query(UPSERT_SQL, [
          chunk.map((x) => x.segment_id), chunk.map((x) => x.direction), chunk.map((x) => x.day_of_week),
          chunk.map((x) => x.slot), chunk.map((x) => x.typical_duration_seconds), chunk.map((x) => x.typical_speed_kph),
          chunk.map((x) => x.sample_count), chunk.map((x) => x.observation_count), chunk.map((x) => x.distinct_days),
          chunk.map((x) => x.confidence), chunk.map(() => windowDays),
        ]);
        written += res.rowCount ?? 0;
      }
      // Les profils qui ne sont plus alimentés par la fenêtre glissante disparaissent.
      await client.query('DELETE FROM historical_profiles WHERE computed_at < $1', [startedAt]);
      const done = await client.query(
        `UPDATE profile_recompute_runs SET status='OK', finished_at=now(), profiles_written=$2
         WHERE id=$1 RETURNING finished_at`, [runId, written]);
      await client.query('COMMIT');

      return {
        runId: runId!, profilesWritten: written, windowDays,
        startedAt: startedAt.toISOString(),
        finishedAt: (done.rows[0].finished_at as Date).toISOString(),
      };
    } catch (e) {
      await client.query('ROLLBACK').catch(() => undefined);
      if (runId) {
        await client.query(
          `UPDATE profile_recompute_runs SET status='FAILED', finished_at=now(), error=$2 WHERE id=$1`,
          [runId, String((e as Error).message).slice(0, 500)]).catch(() => undefined);
      }
      throw e;
    } finally {
      await client.query('SELECT pg_advisory_unlock(hashtext($1))', [LOCK_KEY]).catch(() => undefined);
      client.release();
    }
  }

  /** Vue agrégée pour la console : aucun détail par tronçon. */
  async status() {
    const p = await this.params.get();
    const minSamples = clampInt(p['profiles.minSamples'], 1, 10_000);
    const minConfidence = p['profiles.minConfidence'];
    const [totals, byDay, lastRun] = await Promise.all([
      this.db.query(
        `SELECT count(*)::int AS total,
                count(*) FILTER (WHERE sample_count >= $1 AND confidence >= $2)::int AS usable,
                count(DISTINCT segment_id)::int AS coverage_segments,
                max(computed_at) AS last_computed_at
         FROM historical_profiles`, [minSamples, minConfidence]),
      this.db.query(
        `SELECT day_of_week, count(*)::int AS total,
                count(*) FILTER (WHERE sample_count >= $1 AND confidence >= $2)::int AS usable
         FROM historical_profiles GROUP BY day_of_week ORDER BY day_of_week`, [minSamples, minConfidence]),
      this.db.query(
        `SELECT id, status, window_days, started_at, finished_at, profiles_written, error
         FROM profile_recompute_runs ORDER BY started_at DESC LIMIT 1`),
    ]);
    const t = totals.rows[0];
    const run = lastRun.rows[0];
    return {
      enabled: p['profiles.enabled'] === 1,
      windowDays: clampInt(p['profiles.windowDays'], 1, 365),
      minSamples,
      minConfidence,
      total: t.total,
      usable: t.usable,
      coverageSegments: t.coverage_segments,
      lastComputedAt: t.last_computed_at,
      byDay: byDay.rows.map((r) => ({ dayOfWeek: r.day_of_week, total: r.total, usable: r.usable })),
      lastRun: run ? {
        id: run.id, status: run.status, windowDays: run.window_days, startedAt: run.started_at,
        finishedAt: run.finished_at, profilesWritten: run.profiles_written, error: run.error,
      } : null,
    };
  }

  private async scheduledRecompute(): Promise<void> {
    const p = await this.params.get();
    if (p['profiles.enabled'] !== 1) return;
    const offset = clampInt(p['profiles.utcOffsetMinutes'], -720, 840);
    const now = new Date();
    const clock = localClock(now, offset);
    if (clock.hour < clampInt(p['profiles.recomputeHourLocal'], 0, 23)) return;

    const last = await this.db.query(
      `SELECT started_at, status FROM profile_recompute_runs ORDER BY started_at DESC LIMIT 1`);
    if (last.rows.length) {
      const lastAt: Date = last.rows[0].started_at;
      if (last.rows[0].status === 'OK' && localClock(lastAt, offset).dateKey === clock.dateKey) return;
      if (now.getTime() - lastAt.getTime() < 3_600_000) return; // pas de nouvelle tentative dans l'heure
    }
    try {
      await this.recompute();
    } catch (e) {
      if (!(e instanceof ConflictException) && !(e instanceof ForbiddenException)) throw e;
      this.logger.warn(`Recalcul ignoré : ${(e as Error).message}`);
    }
  }
}

function clampInt(value: number, min: number, max: number): number {
  const n = Number.isFinite(value) ? Math.trunc(value) : min;
  return Math.min(max, Math.max(min, n));
}

function toProfile(r: AggregateRow, p: Awaited<ReturnType<ParametersService['get']>>): ProfileRow[] {
  const slot = PROFILE_SLOTS[r.slot_index];
  if (!slot || !Number.isFinite(r.median_duration) || r.median_duration <= 0 || !Number.isFinite(r.length_m) || r.length_m <= 0) {
    return [];
  }
  const confidence = profileConfidence({
    windows: r.windows, distinctDays: r.distinct_days, medianDurationSeconds: r.median_duration,
    p25DurationSeconds: r.p25_duration, p75DurationSeconds: r.p75_duration,
  }, p);
  return [{
    segment_id: r.segment_id, direction: r.direction, day_of_week: r.day_of_week, slot,
    typical_duration_seconds: r.median_duration,
    typical_speed_kph: (r.length_m * 3.6) / r.median_duration,
    sample_count: r.windows, observation_count: r.observations, distinct_days: r.distinct_days,
    confidence,
  }];
}
