import { ForbiddenException, Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomInt } from 'crypto';
import { DatabaseService } from '../../../shared/database/database.service';
import { ParametersService } from '../../../shared/parameters/parameters.service';
import type { AdminPrincipal } from '../../administration/admin-auth.service';
import { AuditService } from '../../administration/audit.service';
import { StartSimulationDto } from '../dto/simulation.dto';
import {
  ANTANANARIVO_CENTRE, bearingBetween, hotspotInfluenceAt, segmentSpeeds, selectSegments,
  SegmentSpeed, SimSegment, SIMULATION_SCENARIOS, SimulationScenario, simulationClock,
} from './simulation-logic';

const CENTRE_RADIUS_METERS = 12_000;
const BATCH_SIZE = 900;

interface RunConfig {
  tickSeconds: number;
  validityMinutes: number;
  maxSegments: number;
  confidence: number;
  retentionHours: number;
  windowMinutes: number;
  centreLat: number;
  centreLon: number;
  radiusMeters: number;
}

interface ActiveSimulation {
  runId: string;
  scenario: SimulationScenario;
  seed: number;
  config: RunConfig;
  segments: SimSegment[];
  timer?: NodeJS.Timeout;
  ticking: boolean;
}

const clampInt = (v: number, min: number, max: number) =>
  Math.min(max, Math.max(min, Math.round(Number.isFinite(v) ? v : min)));
const clampNumber = (v: number, min: number, max: number) =>
  Math.min(max, Math.max(min, Number.isFinite(v) ? v : min));

/**
 * Simulation de trafic destinée à la démonstration : elle écrit uniquement des agrégats marqués
 * simulated = true dans traffic_statistics, jamais dans gps_observations. Les compteurs de
 * contributeurs réels restent donc à zéro et l'agrégation réelle garde la priorité sur une ligne simulée.
 */
@Injectable()
export class SimulationService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger('Simulation');
  private active: ActiveSimulation | null = null;

  constructor(
    private readonly db: DatabaseService,
    private readonly params: ParametersService,
    private readonly config: ConfigService,
    private readonly audit: AuditService,
  ) {}

  async onModuleInit() {
    try {
      const { rows } = await this.db.query(
        `SELECT * FROM simulation_runs WHERE status='RUNNING' ORDER BY started_at DESC LIMIT 1`);
      if (!rows.length) return;
      if (!this.environmentEnabled() || !this.productionAllowed()) {
        await this.db.query(
          `UPDATE simulation_runs SET status='INTERROMPU', stopped_at=now(),
             config = config || jsonb_build_object('stopReason','NON_REPRISE_AU_DEMARRAGE')
           WHERE status='RUNNING'`);
        return;
      }
      // Un seul run peut être actif : les éventuels doublons restent tracés mais sont clos.
      await this.db.query(
        `UPDATE simulation_runs SET status='INTERROMPU', stopped_at=now(),
           config = config || jsonb_build_object('stopReason','RUN_ABANDONNE')
         WHERE status='RUNNING' AND id <> $1`, [rows[0].id]);
      await this.resume(rows[0]);
    } catch (e) {
      // Une base pas encore migrée ne doit pas empêcher l'API de démarrer.
      this.logger.warn('Simulation non initialisée : ' + (e as Error).message);
    }
  }

  onModuleDestroy() {
    this.clearTimer();
  }

  private environmentEnabled(): boolean {
    return this.config.get<boolean>('simulationEnabled') === true;
  }

  private production(): boolean {
    return this.config.get<string>('nodeEnv') === 'production';
  }

  private productionAllowed(): boolean {
    if (!this.production()) return true;
    return this.config.get<boolean>('simulationAllowProduction') === true;
  }

  private async assertAllowed(): Promise<Awaited<ReturnType<ParametersService['get']>>> {
    if (!this.environmentEnabled()) {
      throw new ForbiddenException({
        code: 'SIMULATION_DISABLED',
        message: 'La simulation n’est pas autorisée sur ce serveur (SIMULATION_ENABLED).',
      });
    }
    const p = await this.params.get();
    if (!this.productionAllowed()) {
      throw new ForbiddenException({
        code: 'SIMULATION_FORBIDDEN_IN_PRODUCTION',
        message: 'La simulation est interdite en production sans autorisation explicite du déploiement.',
      });
    }
    return p;
  }

  private runConfig(
    p: Awaited<ReturnType<ParametersService['get']>>,
    dto: StartSimulationDto,
  ): RunConfig {
    return {
      tickSeconds: clampInt(dto.tickSeconds ?? p['simulation.tickSeconds'], 10, 3600),
      validityMinutes: clampNumber(dto.validityMinutes ?? p['simulation.validityMinutes'], 1, 120),
      maxSegments: clampInt(dto.maxSegments ?? p['simulation.maxSegments'], 50, 10_000),
      confidence: clampNumber(p['simulation.confidence'], 0, 1),
      retentionHours: clampNumber(p['simulation.retentionHours'], 1, 24 * 30),
      windowMinutes: clampInt(p['traffic.windowMinutes'], 1, 60),
      centreLat: ANTANANARIVO_CENTRE.lat,
      centreLon: ANTANANARIVO_CENTRE.lon,
      radiusMeters: CENTRE_RADIUS_METERS,
    };
  }

  /** Démarre un nouveau run après avoir arrêté et purgé le précédent (un seul run actif). */
  async start(actor: AdminPrincipal, ip: string | undefined, dto: StartSimulationDto) {
    const p = await this.assertAllowed();
    const config = this.runConfig(p, dto);
    const scenario: SimulationScenario = dto.scenario ?? 'REALISTE';
    const seed = dto.seed ?? randomInt(1, 2_147_483_647);

    await this.stopActive('REMPLACEE', null, undefined, true);

    const run = (await this.db.query(
      `INSERT INTO simulation_runs (scenario, seed, config, status, created_by)
       VALUES ($1,$2,$3,'RUNNING',$4) RETURNING *`,
      [scenario, seed, JSON.stringify(config), actor.adminId])).rows[0];

    let segments: SimSegment[];
    try {
      segments = await this.loadSegments(config, seed);
    } catch (e) {
      await this.db.query(
        `UPDATE simulation_runs SET status='INTERROMPU', stopped_at=now(),
           config = config || jsonb_build_object('stopReason','CHARGEMENT_IMPOSSIBLE') WHERE id=$1`, [run.id]);
      throw e;
    }
    if (!segments.length) {
      await this.db.query(
        `UPDATE simulation_runs SET status='INTERROMPU', stopped_at=now(),
           config = config || jsonb_build_object('stopReason','AUCUN_SEGMENT') WHERE id=$1`, [run.id]);
      throw new ForbiddenException({
        code: 'SIMULATION_NO_SEGMENTS',
        message: 'Aucun tronçon routier exploitable autour d’Antananarivo. Vérifiez que le fichier ROAD_NETWORK_FILE est présent et que son import a réussi dans les logs Render, puis redéployez l’API.',
      });
    }

    this.active = { runId: run.id, scenario, seed, config, segments, ticking: false };
    this.armTimer(config.tickSeconds);
    await this.tick();
    await this.audit.log({ adminId: actor.adminId, username: actor.username, ip }, 'SIMULATION_STARTED', 'simulation:' + run.id, {
      scenario, seed, segments: segments.length, maxSegments: config.maxSegments,
    });
    this.logger.log('Simulation démarrée (' + scenario + ', ' + segments.length + ' tronçons, graine ' + seed + ')');
    return this.status();
  }

  async stop(actor: AdminPrincipal | null, ip?: string, reason = 'MANUELLE') {
    const stopped = await this.stopActive(reason, actor, ip, true);
    if (actor && stopped) {
      await this.audit.log({ adminId: actor.adminId, username: actor.username, ip }, 'SIMULATION_STOPPED', 'simulation', { reason });
    }
    return this.status();
  }

  async reset(actor: AdminPrincipal, ip: string | undefined) {
    await this.stopActive('REINITIALISEE', null, undefined, true);
    await this.db.query(`DELETE FROM traffic_statistics WHERE simulated = true`);
    await this.audit.log({ adminId: actor.adminId, username: actor.username, ip }, 'SIMULATION_RESET', 'simulation');
    return this.status();
  }

  /** Tick manuel : utile pour vérifier immédiatement le rendu après un démarrage. */
  async tickNow() {
    await this.tick();
    return this.status();
  }

  async status() {
    const p = await this.params.get();
    const { rows } = await this.db.query(
      `SELECT * FROM simulation_runs ORDER BY started_at DESC LIMIT 1`);
    const run = rows[0] ? this.runView(rows[0]) : null;
    const network = (await this.db.query(
      `SELECT count(*)::int AS total,
              count(*) FILTER (WHERE free_flow_kph > 0
                AND ST_DWithin(geom::geography,
                  ST_SetSRID(ST_MakePoint($1,$2),4326)::geography, $3))::int AS usable_near_centre
       FROM road_segments`,
      [ANTANANARIVO_CENTRE.lon, ANTANANARIVO_CENTRE.lat, CENTRE_RADIUS_METERS])).rows[0];
    const counts = (await this.db.query(
      `SELECT count(*) FILTER (WHERE simulated)::int AS simulated_fresh,
              count(*) FILTER (WHERE NOT simulated)::int AS real_fresh,
              max(computed_at) FILTER (WHERE simulated) AS last_simulated,
              max(computed_at) FILTER (WHERE NOT simulated) AS last_real
       FROM (SELECT DISTINCT ON (segment_id, direction) simulated, computed_at
             FROM traffic_statistics WHERE valid_until > now()
             ORDER BY segment_id, direction, window_start DESC) x`)).rows[0];
    return {
      enabled: this.environmentEnabled() && this.productionAllowed(),
      environmentEnabled: this.environmentEnabled(),
      production: this.production(),
      productionAllowed: this.productionAllowed(),
      running: this.active !== null && run?.status === 'RUNNING',
      run,
      network: {
        totalSegments: network?.total ?? 0,
        usableSegments: network?.usable_near_centre ?? 0,
      },
      data: {
        simulatedFreshSegments: counts?.simulated_fresh ?? 0,
        realFreshSegments: counts?.real_fresh ?? 0,
        lastSimulatedAt: counts?.last_simulated ?? null,
        lastRealAt: counts?.last_real ?? null,
      },
      params: {
        tickSeconds: p['simulation.tickSeconds'],
        validityMinutes: p['simulation.validityMinutes'],
        maxSegments: p['simulation.maxSegments'],
        confidence: p['simulation.confidence'],
        retentionHours: p['simulation.retentionHours'],
      },
      provenance: 'DONNEES_SIMULEES_NON_REELLES',
      warning: 'Les agrégats simulés ne sont pas des mesures réelles et ne doivent pas être présentés comme telles.',
    };
  }

  async previewSegments() {
    const { rows } = await this.db.query(
      `SELECT DISTINCT ON (t.segment_id)
         t.segment_id, s.name, s.free_flow_kph,
         ST_AsGeoJSON(s.geom)::json AS geometry,
         t.mean_speed_kph, t.state, t.valid_until
       FROM traffic_statistics t
       JOIN road_segments s ON s.id = t.segment_id
       WHERE t.simulated = true
         AND t.valid_until > now()
         AND ST_DWithin(
           s.geom::geography,
           ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography,
           $3
         )
       ORDER BY t.segment_id, t.window_start DESC, t.direction ASC
       LIMIT 10000`,
      [ANTANANARIVO_CENTRE.lon, ANTANANARIVO_CENTRE.lat, CENTRE_RADIUS_METERS],
    );
    return {
      segments: rows.map((row) => ({
        segmentId: row.segment_id,
        name: row.name,
        geometry: row.geometry,
        state: row.state,
        meanSpeedKph: Math.round(Number(row.mean_speed_kph)),
        freeFlowKph: Number(row.free_flow_kph),
        simulated: true,
        validUntil: row.valid_until,
      })),
    };
  }

  private runView(r: any) {
    return {
      id: r.id,
      scenario: r.scenario,
      seed: Number(r.seed),
      status: r.status,
      startedAt: r.started_at,
      stoppedAt: r.stopped_at,
      lastTickAt: r.last_tick_at,
      segmentsWritten: r.segments_written,
      config: r.config,
      createdBy: r.created_by,
    };
  }

  private armTimer(tickSeconds: number) {
    this.clearTimer();
    if (!this.active) return;
    const timer = setInterval(() => { void this.tick(); }, tickSeconds * 1000);
    timer.unref();
    this.active.timer = timer;
  }

  private clearTimer() {
    if (this.active?.timer) clearInterval(this.active.timer);
    if (this.active) this.active.timer = undefined;
  }

  private async stopActive(
    reason: string,
    actor: AdminPrincipal | null,
    ip: string | undefined,
    purge: boolean,
  ): Promise<boolean> {
    this.clearTimer();
    this.active = null;
    const upd = await this.db.query(
      `UPDATE simulation_runs SET status='STOPPED', stopped_at=now(),
         config = config || jsonb_build_object('stopReason',$1::text)
       WHERE status='RUNNING'`, [reason]);
    if (purge) await this.db.query(`DELETE FROM traffic_statistics WHERE simulated = true`);
    void actor; void ip; // l'audit est écrit par l'appelant lorsqu'il y a un acteur
    return (upd.rowCount ?? 0) > 0;
  }

  private async resume(run: any) {
    const scenario: SimulationScenario = SIMULATION_SCENARIOS.includes(run.scenario) ? run.scenario : 'REALISTE';
    const p = await this.params.get();
    // On reprend la configuration enregistrée avec le run pour rester reproductible.
    const config: RunConfig = { ...this.runConfig(p, { scenario, seed: Number(run.seed) }), ...(run.config ?? {}) };
    const segments = await this.loadSegments(config, Number(run.seed));
    if (!segments.length) {
      await this.db.query(
        `UPDATE simulation_runs SET status='INTERROMPU', stopped_at=now(),
           config = config || jsonb_build_object('stopReason','AUCUN_SEGMENT') WHERE id=$1`, [run.id]);
      return;
    }
    await this.db.query(
      `DELETE FROM traffic_statistics
       WHERE simulated = true AND NOT (segment_id = ANY($1::uuid[]))`,
      [segments.map((segment) => segment.id)],
    );
    this.active = {
      runId: run.id, scenario, seed: Number(run.seed), config, segments, ticking: false,
    };
    this.armTimer(config.tickSeconds);
    await this.tick();
    this.logger.log('Simulation reprise après redémarrage (' + scenario + ', ' + segments.length + ' tronçons)');
  }

  private async loadSegments(config: RunConfig, seed: number): Promise<SimSegment[]> {
    const { rows } = await this.db.query(
      `SELECT id, external_id, oneway, free_flow_kph AS free_flow_kph,
              ST_X(ST_LineInterpolatePoint(geom, 0.5)) AS lon,
              ST_Y(ST_LineInterpolatePoint(geom, 0.5)) AS lat,
              degrees(ST_Azimuth(ST_StartPoint(geom), ST_EndPoint(geom))) AS azimuth,
              ST_Length(geom::geography) AS length_m
       FROM road_segments
       WHERE free_flow_kph > 0
         AND ST_DWithin(geom::geography,
               ST_SetSRID(ST_MakePoint($1,$2),4326)::geography, $3)`,
      [config.centreLon, config.centreLat, config.radiusMeters]);

    const candidates: SimSegment[] = rows
      .map((r: any) => {
        const lat = Number(r.lat), lon = Number(r.lon);
        const azimuth = Number(r.azimuth), freeFlowKph = Number(r.free_flow_kph);
        const lengthM = Number(r.length_m);
        const externalId = String(r.external_id ?? r.id);
        const corridorParts = /^(.*):(\d+):(\d+)$/.exec(externalId);
        if (![lat, lon, azimuth, freeFlowKph, lengthM].every(Number.isFinite)) return null;
        if (lengthM < 1 || freeFlowKph <= 0) return null;
        return {
          id: r.id,
          corridorId: corridorParts ? `${corridorParts[1]}:${corridorParts[2]}` : externalId,
          sequence: corridorParts ? Number(corridorParts[3]) : 0,
          oneway: r.oneway === true,
          freeFlowKph,
          lat,
          lon,
          azimuth: (azimuth + 360) % 360,
          bearingToCentre: bearingBetween(lat, lon, config.centreLat, config.centreLon),
          hotspotInfluence: hotspotInfluenceAt(lat, lon),
          lengthM,
        } as SimSegment;
      })
      .filter((s: SimSegment | null): s is SimSegment => s !== null);

    return selectSegments(candidates, seed, config.maxSegments);
  }

  private async tick(): Promise<void> {
    const active = this.active;
    if (!active || active.ticking) return;
    active.ticking = true;
    try {
      const p = await this.params.get();
      if (!this.environmentEnabled()) {
        await this.stopActive('DESACTIVEE', null, undefined, true);
        return;
      }
      if (!this.productionAllowed()) {
        await this.stopActive('PRODUCTION_INTERDITE', null, undefined, true);
        return;
      }

      const now = new Date();
      const clock = simulationClock(now, active.scenario === 'HEURE_POINTE' ? 18 : undefined);
      const windowMs = active.config.windowMinutes * 60_000;
      const windowStart = new Date(Math.floor(now.getTime() / windowMs) * windowMs);
      const thresholds = {
        'traffic.fluidRatio': p['traffic.fluidRatio'],
        'traffic.slowRatio': p['traffic.slowRatio'],
      };

      const speeds: SegmentSpeed[] = [];
      for (const segment of active.segments) {
        speeds.push(...segmentSpeeds(segment, active.scenario, clock, active.seed, thresholds));
      }

      let written = 0;
      for (let i = 0; i < speeds.length; i += BATCH_SIZE) {
        if (this.active !== active) return; // arrêt demandé pendant l'écriture
        const chunk = speeds.slice(i, i + BATCH_SIZE);
        const res = await this.upsert(chunk, windowStart, active);
        written += res;
      }

      await this.db.query(
        `UPDATE simulation_runs SET last_tick_at=now(), segments_written=$2 WHERE id=$1`,
        [active.runId, written]);
      await this.db.query(
        `DELETE FROM traffic_statistics WHERE simulated=true AND window_end < now() - make_interval(hours => $1)`,
        [p['simulation.retentionHours']]);
      this.logger.log('Tick ' + active.runId + ' : ' + written + ' agrégats simulés sur ' + active.segments.length + ' tronçons');
    } catch (e) {
      this.logger.error('Échec du tick de simulation : ' + (e as Error).message);
    } finally {
      active.ticking = false;
    }
  }

  /** Insère les agrégats simulés sans jamais écraser une mesure réelle de la même fenêtre. */
  private async upsert(chunk: SegmentSpeed[], windowStart: Date, active: ActiveSimulation): Promise<number> {
    const res = await this.db.query(
      `INSERT INTO traffic_statistics
         (segment_id, direction, window_start, window_end, mean_speed_kph, median_speed_kph, sample_count,
          contributor_count, confidence, state, source, simulated, simulation_run_id, computed_at, valid_until)
       SELECT u.id, u.direction, $3::timestamptz,
              $3::timestamptz + make_interval(mins => $4),
              u.speed, u.speed, 0, 0, $5, u.state, 'SIMULATED', true, $6, now(),
              now() + make_interval(mins => $7)
       FROM unnest($1::uuid[], $2::smallint[], $8::float8[], $9::text[])
         AS u(id, direction, speed, state)
       ON CONFLICT (segment_id, direction, window_start) DO UPDATE SET
         mean_speed_kph=EXCLUDED.mean_speed_kph, median_speed_kph=EXCLUDED.median_speed_kph,
         sample_count=0, contributor_count=0, confidence=EXCLUDED.confidence,
         state=EXCLUDED.state, source='SIMULATED', simulated=true,
         simulation_run_id=EXCLUDED.simulation_run_id, computed_at=now(), valid_until=EXCLUDED.valid_until
       WHERE traffic_statistics.simulated = true`,
      [
        chunk.map((r) => r.segmentId), chunk.map((r) => r.direction), windowStart,
        active.config.windowMinutes, active.config.confidence, active.runId,
        active.config.validityMinutes, chunk.map((r) => r.speedKph), chunk.map((r) => r.state),
      ]);
    return res.rowCount ?? 0;
  }
}
