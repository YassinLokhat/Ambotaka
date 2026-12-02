import {
  ConflictException, ForbiddenException, Injectable, Logger, OnModuleDestroy, OnModuleInit, UnprocessableEntityException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PoolClient } from 'pg';
import { DatabaseService } from '../../shared/database/database.service';
import { ParametersService } from '../../shared/parameters/parameters.service';
import { classify, TrafficState } from './traffic-logic';
import { RouteTrafficPathDto } from './dto/route-traffic-preview.dto';

export const SIMULATION_SCENARIOS = ['calme', 'matin', 'soir', 'demo_recommandation'] as const;
export type Scenario = typeof SIMULATION_SCENARIOS[number];

const RUNNER_LOCK_ID = 261130;
const PREVIEW_STATES: TrafficState[] = ['CONGESTIONNE', 'RALENTI', 'FLUIDE'];

function routeOffset(routeId: string): number {
  let hash = 2166136261;
  for (let i = 0; i < routeId.length; i++) {
    hash = Math.imul(hash ^ routeId.charCodeAt(i), 16777619) >>> 0;
  }
  return hash % PREVIEW_STATES.length;
}

export function previewStateAt(index: number, routeId: string): TrafficState {
  return PREVIEW_STATES[(index + routeOffset(routeId)) % PREVIEW_STATES.length];
}

export function deterministicNoise(segmentId: string, windowKey: string, seed: number): number {
  let hash = seed >>> 0;
  for (let i = 0; i < segmentId.length + windowKey.length; i++) {
    const c = segmentId.charCodeAt(i % segmentId.length) ^ windowKey.charCodeAt(i % windowKey.length);
    hash = (Math.imul(hash, 1664525) + c + 1013904223) >>> 0;
  }
  return ((hash % 1001) / 1000 - 0.5) * 0.10;
}

@Injectable()
export class SimulationService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(SimulationService.name);
  private timer: NodeJS.Timeout | null = null;
  private activeRunId: string | null = null;
  private runnerClient: PoolClient | null = null;
  private tickPromise: Promise<void> | null = null;
  private operationInProgress = false;

  constructor(
    private readonly db: DatabaseService,
    private readonly params: ParametersService,
    private readonly config: ConfigService,
  ) {}

  async onModuleInit() {
    await this.resumeRunningRun();
  }

  async onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    await this.releaseRunnerLock();
  }

  private productionAllowed(params: Awaited<ReturnType<ParametersService['get']>>) {
    return this.config.get('nodeEnv') !== 'production' || params['simulation.allowProduction'] === 1;
  }

  private assertCanRun(params: Awaited<ReturnType<ParametersService['get']>>) {
    if (params['simulation.enabled'] !== 1) {
      throw new ForbiddenException({ code: 'SIMULATION_DISABLED', message: 'La simulation est désactivée dans la configuration.' });
    }
    if (!this.productionAllowed(params)) {
      throw new ForbiddenException({
        code: 'SIMULATION_PRODUCTION_NOT_ALLOWED',
        message: 'La simulation en production doit être autorisée explicitement dans la configuration.',
      });
    }
    if (!Number.isInteger(params['simulation.tickSeconds']) || params['simulation.tickSeconds'] < 5
      || !Number.isInteger(params['simulation.validityMinutes']) || params['simulation.validityMinutes'] < 1
      || !Number.isInteger(params['simulation.maxSegments']) || params['simulation.maxSegments'] < 1
      || params['simulation.maxSegments'] > 10_000
      || params['simulation.confidence'] < 0 || params['simulation.confidence'] > 1
      || !Number.isInteger(params['traffic.windowMinutes']) || params['traffic.windowMinutes'] < 1) {
      throw new UnprocessableEntityException({
        code: 'INVALID_SIMULATION_CONFIGURATION',
        message: 'Les paramètres de la simulation sont invalides. Vérifiez la configuration avant de démarrer.',
      });
    }
  }

  private async acquireRunnerLock(): Promise<boolean> {
    if (this.runnerClient) return true;
    const client = await this.db.pool.connect();
    try {
      const { rows } = await client.query('SELECT pg_try_advisory_lock($1) AS acquired', [RUNNER_LOCK_ID]);
      if (!rows[0]?.acquired) {
        client.release();
        return false;
      }
      this.runnerClient = client;
      return true;
    } catch (error) {
      client.release();
      throw error;
    }
  }

  private async releaseRunnerLock() {
    const client = this.runnerClient;
    if (!client) return;
    this.runnerClient = null;
    try {
      await client.query('SELECT pg_advisory_unlock($1)', [RUNNER_LOCK_ID]);
    } finally {
      client.release();
    }
  }

  async resumeRunningRun() {
    const { rows } = await this.db.query<{ id: string }>(
      `SELECT id FROM simulation_runs WHERE status='RUNNING' ORDER BY started_at DESC LIMIT 1`,
    );
    if (!rows.length) return;

    if (!(await this.acquireRunnerLock())) return;
    let resumed = false;
    try {
      const params = await this.params.get();
      if (params['simulation.enabled'] !== 1 || !this.productionAllowed(params)) {
        await this.db.query(
          `UPDATE simulation_runs SET status='INTERROMPU', stopped_at=now(),
             last_error='Simulation non autorisée au redémarrage'
           WHERE id=$1 AND status='RUNNING'`,
          [rows[0].id],
        );
        await this.db.query('DELETE FROM traffic_statistics WHERE simulated=true');
        return;
      }
      try {
        this.assertCanRun(params);
      } catch (error) {
        if (!(error instanceof UnprocessableEntityException)) throw error;
        const message = 'Paramètres de simulation invalides au redémarrage';
        await this.db.query(
          `UPDATE simulation_runs SET status='INTERROMPU', stopped_at=now(), last_error=$2
           WHERE id=$1 AND status='RUNNING'`,
          [rows[0].id, message],
        );
        await this.db.query('DELETE FROM traffic_statistics WHERE simulated=true');
        this.logger.error(`${message} (${rows[0].id})`);
        return;
      }
      this.activeRunId = rows[0].id;
      this.startTimer(params['simulation.tickSeconds']);
      resumed = true;
    } finally {
      if (!resumed) await this.releaseRunnerLock();
    }
  }

  async status() {
    const [runs, params] = await Promise.all([
      this.db.query(`SELECT * FROM simulation_runs ORDER BY started_at DESC LIMIT 20`),
      this.params.get(),
    ]);
    const activeRunId = runs.rows.find((run) => run.status === 'RUNNING')?.id ?? null;
    return {
      activeRunId,
      enabled: params['simulation.enabled'] === 1,
      routePreviewEnabled: params['simulation.routePreviewEnabled'] === 1,
      productionAllowed: this.productionAllowed(params),
      runs: runs.rows,
    };
  }

  async previewRoutes(routes: RouteTrafficPathDto[]) {
    const params = await this.params.get();
    if (params['simulation.routePreviewEnabled'] !== 1) {
      throw new ForbiddenException({
        code: 'SIMULATION_ROUTE_PREVIEW_DISABLED',
        message: 'L’aperçu simulé du trafic sur les itinéraires est désactivé.',
      });
    }

    const generatedAt = new Date().toISOString();
    const previews = await Promise.all(routes.map(async (route) => {
      const line = JSON.stringify({
        type: 'LineString',
        coordinates: route.coordinates.map(({ lon, lat }) => [lon, lat]),
      });
      const { rows } = await this.db.query<{
        id: string; name: string | null; geometry: { type: 'LineString'; coordinates: [number, number][] };
        length_m: number; free_flow_kph: number;
      }>(
        `WITH route AS (
           SELECT ST_SetSRID(ST_GeomFromGeoJSON($1), 4326) AS geom
         ), candidates AS (
           SELECT DISTINCT ON (s.id)
             s.id::text, s.name, ST_AsGeoJSON(s.geom)::json AS geometry,
             ST_Length(s.geom::geography) AS length_m, s.free_flow_kph,
             ST_LineLocatePoint(r.geom, ST_ClosestPoint(r.geom, ST_LineInterpolatePoint(s.geom, 0.5))) AS route_position,
             ST_Distance(s.geom::geography, r.geom::geography) AS distance_m
           FROM route r
           JOIN road_segments s ON s.free_flow_kph > 0
             AND ST_DWithin(s.geom::geography, r.geom::geography, 25)
           ORDER BY s.id, distance_m
         )
         SELECT id, name, geometry, length_m, free_flow_kph
         FROM candidates
         ORDER BY route_position, id
         LIMIT 300`,
        [line],
      );

      const segments = rows.map((segment, index) => {
        const state = previewStateAt(index, route.id);
        const noise = deterministicNoise(segment.id, route.id, 261130) * 0.2;
        const speedFactor = state === 'CONGESTIONNE'
          ? Math.max(0.1, params['traffic.slowRatio'] * 0.65 + noise)
          : state === 'RALENTI'
            ? (params['traffic.slowRatio'] + params['traffic.fluidRatio']) / 2 + noise
            : params['traffic.fluidRatio'] + (1 - params['traffic.fluidRatio']) / 2 + noise;
        const meanSpeedKph = Math.max(5, Number(segment.free_flow_kph) * speedFactor);
        return {
          segmentId: segment.id,
          direction: 0,
          name: segment.name,
          geometry: segment.geometry,
          state: classify(meanSpeedKph, Number(segment.free_flow_kph), params),
          meanSpeedKph: Math.round(meanSpeedKph),
          sampleCount: 0,
          confidence: 0,
          source: 'SIMULATION',
          simulated: true,
          observedAt: generatedAt,
          computedAt: generatedAt,
          validUntil: generatedAt,
          lengthMeters: Number(segment.length_m),
          freeFlowKph: Number(segment.free_flow_kph),
        };
      });

      const simulatedSeconds = segments.reduce((total, segment) =>
        total + segment.lengthMeters / (segment.meanSpeedKph / 3.6), 0);
      const referenceSeconds = segments.reduce((total, segment) =>
        total + segment.lengthMeters / (segment.freeFlowKph / 3.6), 0);
      const matchedLengthMeters = segments.reduce((total, segment) => total + segment.lengthMeters, 0);

      return {
        routeId: route.id,
        simulated: true,
        generatedAt,
        matchedSegments: segments.length,
        coveragePercent: Math.min(100, Math.round(matchedLengthMeters / route.distanceMeters * 100)),
        estimatedDurationSeconds: segments.length
          ? Math.round(route.durationSeconds + Math.max(0, simulatedSeconds - referenceSeconds))
          : route.durationSeconds,
        stateCounts: segments.reduce((counts, segment) => {
          counts[segment.state] = (counts[segment.state] ?? 0) + 1;
          return counts;
        }, {} as Record<string, number>),
        segments: segments.map(({ lengthMeters: _length, freeFlowKph: _freeFlow, ...segment }) => segment),
      };
    }));

    return { mode: 'SIMULATION', generatedAt, routes: previews };
  }

  async start(scenario: Scenario, seed: number, createdBy?: string) {
    if (this.operationInProgress) {
      throw new ConflictException({ code: 'SIMULATION_OPERATION_IN_PROGRESS', message: 'Une opération de simulation est déjà en cours.' });
    }
    this.operationInProgress = true;
    try {
      const params = await this.params.get();
      this.assertCanRun(params);
      if (!(await this.acquireRunnerLock())) {
        throw new ConflictException({ code: 'SIMULATION_ALREADY_RUNNING', message: 'Une simulation est déjà exécutée par une autre instance.' });
      }

      try {
        if (this.activeRunId) await this.stopActiveRun(false);
        await this.db.query(
          `UPDATE simulation_runs SET status='INTERROMPU', stopped_at=now(),
             last_error='Remplacée par une nouvelle simulation'
           WHERE status='RUNNING'`,
        );
        const ins = await this.db.query(
          `INSERT INTO simulation_runs (scenario, seed, config, status, created_by)
           VALUES ($1,$2,$3,'RUNNING',$4) RETURNING id`,
          [scenario, seed, { scenario, seed }, createdBy ?? null],
        );
        this.activeRunId = ins.rows[0].id;
        this.startTimer(params['simulation.tickSeconds']);
        await this.tick();
        return this.status();
      } catch (error) {
        if (this.activeRunId) await this.interruptActiveRun(error);
        else await this.releaseRunnerLock();
        throw error;
      }
    } finally {
      this.operationInProgress = false;
    }
  }

  async stop() {
    if (this.operationInProgress) {
      throw new ConflictException({ code: 'SIMULATION_OPERATION_IN_PROGRESS', message: 'Une opération de simulation est déjà en cours.' });
    }
    this.operationInProgress = true;
    try {
      if (this.activeRunId) {
        await this.stopActiveRun();
      } else {
        await this.db.query<{ id: string }>(
          `UPDATE simulation_runs SET status='STOPPED', stopped_at=now()
           WHERE status='RUNNING' RETURNING id`,
        );
        await this.db.query('DELETE FROM traffic_statistics WHERE simulated=true');
      }
      return this.status();
    } finally {
      this.operationInProgress = false;
    }
  }

  private async stopActiveRun(releaseLock = true) {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    const runId = this.activeRunId;
    if (this.tickPromise) await this.tickPromise;
    if (runId) {
      await this.db.query(
        `UPDATE simulation_runs SET status='STOPPED', stopped_at=now()
         WHERE id=$1 AND status='RUNNING'`,
        [runId],
      );
    }
    this.activeRunId = null;
    await this.db.query('DELETE FROM traffic_statistics WHERE simulated=true');
    if (releaseLock) await this.releaseRunnerLock();
  }

  private async interruptActiveRun(error: unknown) {
    const runId = this.activeRunId;
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.activeRunId = null;
    try {
      if (runId) {
        const message = error instanceof Error ? error.message.slice(0, 300) : 'Erreur inconnue';
        await this.db.query(
          `UPDATE simulation_runs SET status='INTERROMPU', stopped_at=now(), last_error=$2
           WHERE id=$1 AND status='RUNNING'`,
          [runId, message],
        );
      }
      await this.db.query('DELETE FROM traffic_statistics WHERE simulated=true');
    } finally {
      this.logger.error(`Simulation interrompue (${runId ?? 'sans identifiant'}): ${error instanceof Error ? error.stack ?? error.message : String(error)}`);
      await this.releaseRunnerLock();
    }
  }

  private startTimer(seconds: number) {
    if (this.timer) clearInterval(this.timer);
    this.timer = setInterval(() => {
      void this.tick().catch((error: unknown) =>
        this.interruptActiveRun(error).catch((cleanupError: unknown) => {
          this.logger.error(`Échec du nettoyage de la simulation: ${cleanupError instanceof Error ? cleanupError.stack ?? cleanupError.message : String(cleanupError)}`);
        }));
    }, seconds * 1000);
    this.timer.unref();
  }

  async tick() {
    if (!this.activeRunId) return;
    if (this.tickPromise) return this.tickPromise;
    const runId = this.activeRunId;
    const pending = this.processTick(runId).finally(() => {
      if (this.tickPromise === pending) this.tickPromise = null;
    });
    this.tickPromise = pending;
    return pending;
  }

  private async processTick(runId: string) {
    try {
      const params = await this.params.get();
      this.assertCanRun(params);
      const run = await this.db.query<{ scenario: Scenario; seed: number }>(
        `SELECT scenario, seed FROM simulation_runs WHERE id=$1 AND status='RUNNING'`,
        [runId],
      );
      if (!run.rows.length) {
        if (this.activeRunId === runId) this.activeRunId = null;
        if (this.timer) clearInterval(this.timer);
        this.timer = null;
        await this.releaseRunnerLock();
        return;
      }
      const { scenario, seed } = run.rows[0];
      const windowMs = params['traffic.windowMinutes'] * 60_000;
      const windowStart = new Date(Math.floor(Date.now() / windowMs) * windowMs);
      const windowEnd = new Date(windowStart.getTime() + windowMs);
      const validUntil = new Date(windowEnd.getTime() + params['simulation.validityMinutes'] * 60_000);
      const windowKey = windowStart.toISOString();

      const segments = await this.db.query<{
        id: string; lat: number; free_flow_kph: number;
      }>(
        `SELECT id::text, ST_Y(ST_Centroid(geom)) AS lat, free_flow_kph
         FROM road_segments
         WHERE free_flow_kph > 0
         ORDER BY CASE WHEN $2='demo_recommandation'
           AND ST_Y(ST_Centroid(geom)) BETWEEN -18.89 AND -18.87 THEN 0 ELSE 1 END, id
         LIMIT $1`,
        [params['simulation.maxSegments'], scenario],
      );

      const profileFactor = scenario === 'calme' ? 0.95
        : scenario === 'matin' ? 0.42
          : scenario === 'soir' ? 0.38 : 1;
      const speeds = segments.rows.map((segment) => {
        const demoFactor = scenario === 'demo_recommandation'
          && segment.lat > -18.89 && segment.lat < -18.87 ? 0.45 : 1;
        const factor = profileFactor * demoFactor
          * (1 + deterministicNoise(segment.id, windowKey, seed));
        const mean = Math.max(5, Number(segment.free_flow_kph) * factor);
        const median = mean * (1 + deterministicNoise(segment.id, 'median', seed) * 0.3);
        return {
          id: segment.id,
          mean,
          median,
          state: classify(mean, Number(segment.free_flow_kph), params),
        };
      });

      if (speeds.length) {
        await this.db.query(
          `WITH active_run AS (
             SELECT id FROM simulation_runs WHERE id=$6 AND status='RUNNING' FOR UPDATE
           )
           INSERT INTO traffic_statistics
           (segment_id,direction,window_start,window_end,mean_speed_kph,median_speed_kph,
            sample_count,contributor_count,confidence,state,source,valid_until,simulated,simulation_run_id)
           SELECT input.segment_id,0,$2,$3,input.mean_speed,input.median_speed,0,0,$4,input.state,
                  'SIMULATION',$5,true,active_run.id
           FROM unnest($1::uuid[],$7::float8[],$8::float8[],$9::text[])
             AS input(segment_id,mean_speed,median_speed,state)
           CROSS JOIN active_run
           ON CONFLICT (segment_id,direction,window_start,simulated)
           DO UPDATE SET mean_speed_kph=EXCLUDED.mean_speed_kph,
            median_speed_kph=EXCLUDED.median_speed_kph, confidence=EXCLUDED.confidence,
            state=EXCLUDED.state, valid_until=EXCLUDED.valid_until,
            simulated=true, simulation_run_id=EXCLUDED.simulation_run_id,
            source='SIMULATION', computed_at=now()`,
          [
            speeds.map((s) => s.id), windowStart, windowEnd, params['simulation.confidence'], validUntil,
            runId, speeds.map((s) => s.mean), speeds.map((s) => s.median), speeds.map((s) => s.state),
          ],
        );
      }
      await this.db.query(
        `UPDATE simulation_runs SET last_tick_at=now(), segments_written=segments_written+$1
         WHERE id=$2 AND status='RUNNING'`,
        [speeds.length, runId],
      );
    } finally {
      if (this.activeRunId !== runId && this.timer) {
        clearInterval(this.timer);
        this.timer = null;
      }
    }
  }
}
