import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DatabaseService } from '../../shared/database/database.service';
import { ParametersService } from '../../shared/parameters/parameters.service';

type Scenario = 'calme' | 'matin' | 'soir' | 'demo_recommandation';

@Injectable()
export class SimulationService implements OnModuleInit, OnModuleDestroy {
  private timer: NodeJS.Timeout | null = null;
  private activeRunId: string | null = null;

  constructor(
    private readonly db: DatabaseService,
    private readonly params: ParametersService,
    private readonly config: ConfigService,
  ) {}

  onModuleInit() {
    void this.resumeRunningRun();
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  async resumeRunningRun() {
    const { rows } = await this.db.query(
      `SELECT id FROM simulation_runs WHERE status='RUNNING' ORDER BY started_at DESC LIMIT 1`,
    );
    if (!rows.length) return;
    this.activeRunId = rows[0].id;
    const p = await this.params.get();
    this.startTimer(p['simulation.tickSeconds']);
  }

  async status() {
    const { rows } = await this.db.query(
      `SELECT * FROM simulation_runs ORDER BY started_at DESC LIMIT 20`,
    );
    return { activeRunId: this.activeRunId, runs: rows };
  }

  async start(scenario: Scenario, seed: number, createdBy?: string) {
    const p = await this.params.get();
    if (p['simulation.enabled'] !== 1) throw new Error('SIMULATION_DISABLED');
    if (this.config.get('nodeEnv') === 'production' && p['simulation.allowProduction'] !== 1) {
      throw new Error('SIMULATION_PRODUCTION_NOT_ALLOWED');
    }
    await this.stopInternal();
    const ins = await this.db.query(
      `INSERT INTO simulation_runs (scenario, seed, config, status, created_by)
       VALUES ($1,$2,$3,'RUNNING',$4) RETURNING id`,
      [scenario, seed, { scenario, seed }, createdBy ?? null],
    );
    this.activeRunId = ins.rows[0].id;
    this.startTimer(p['simulation.tickSeconds']);
    await this.tick();
    return this.status();
  }

  async stop() {
    await this.stopInternal();
    return this.status();
  }

  private async stopInternal() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    if (this.activeRunId) {
      await this.db.query(
        `UPDATE simulation_runs SET status='STOPPED', stopped_at=now()
         WHERE id=$1 AND status='RUNNING'`,
        [this.activeRunId],
      );
    }
    this.activeRunId = null;
    await this.db.query(
      `DELETE FROM traffic_statistics WHERE simulated=true`,
    );
  }

  private startTimer(seconds: number) {
    if (this.timer) clearInterval(this.timer);
    this.timer = setInterval(() => void this.tick(), Math.max(5, seconds) * 1000);
  }

  private deterministicNoise(segmentId: string, windowStart: string, seed: number) {
    let hash = seed >>> 0;
    for (let i = 0; i < segmentId.length + windowStart.length; i++) {
      const c = segmentId.charCodeAt(i % segmentId.length) ^ windowStart.charCodeAt(i % windowStart.length);
      hash = (hash * 1664525 + c + 1013904223) >>> 0;
    }
    return ((hash % 1001) / 1000 - 0.5) * 0.10;
  }

  async tick() {
    if (!this.activeRunId) return;
    const p = await this.params.get();
    const run = await this.db.query<{ scenario: string; seed: number }>(
      `SELECT scenario, seed FROM simulation_runs WHERE id=$1`,
      [this.activeRunId],
    );
    if (!run.rows.length) return;
    const { scenario, seed } = run.rows[0];

    const now = new Date();
    const minute = now.getUTCMinutes();
    const windowMinute = Math.floor(minute / 5) * 5;
    const windowStart = new Date(now);
    windowStart.setUTCMinutes(windowMinute, 0, 0);
    const windowEnd = new Date(windowStart.getTime() + 5 * 60 * 1000);
    const validUntil = new Date(windowEnd.getTime() + p['simulation.validityMinutes'] * 60 * 1000);
    const windowKey = windowStart.toISOString();

    const hour = (windowStart.getUTCHours() + 3) % 24;
    let profileFactor = 1;
    if (['matin', 'demo_recommandation'].includes(scenario) && hour >= 6 && hour < 9) profileFactor = 0.42;
    if (scenario === 'soir' && hour >= 16 && hour < 19) profileFactor = 0.38;
    if (scenario === 'calme') profileFactor = 0.95;

    const segments = await this.db.query(
      `SELECT id::text, ST_X(ST_Centroid(geom)) lon, ST_Y(ST_Centroid(geom)) lat,
              COALESCE(free_flow_kph,30) free_flow_kph
       FROM road_segments
       WHERE free_flow_kph IS NOT NULL
       LIMIT $1`,
      [p['simulation.maxSegments']],
    );
    let written = 0;
    for (const s of segments.rows) {
      let factor = profileFactor;
      if (scenario === 'demo_recommandation') factor *= s.lat > -18.89 && s.lat < -18.87 ? 0.45 : 1;
      factor *= 1 + this.deterministicNoise(s.id, windowKey, seed);
      const mean = Math.max(5, Number(s.free_flow_kph) * factor);
      const median = mean * (1 + this.deterministicNoise(s.id, 'median', seed) * 0.3);
      const state = mean / Number(s.free_flow_kph) < 0.4 ? 'CONGESTIONNE'
        : mean / Number(s.free_flow_kph) < 0.7 ? 'RALENTI' : 'FLUIDE';
      await this.db.query(
        `INSERT INTO traffic_statistics
         (segment_id,direction,window_start,window_end,mean_speed_kph,median_speed_kph,
          sample_count,contributor_count,confidence,state,source,valid_until,simulated,simulation_run_id)
         VALUES ($1,0,$2,$3,$4,$5,0,0,$6,$7,'SIMULATION',$8,true,$9)
         ON CONFLICT (segment_id,direction,window_start)
         DO UPDATE SET mean_speed_kph=EXCLUDED.mean_speed_kph,
          median_speed_kph=EXCLUDED.median_speed_kph, confidence=EXCLUDED.confidence,
          state=EXCLUDED.state, valid_until=EXCLUDED.valid_until,
          simulated=true, simulation_run_id=EXCLUDED.simulation_run_id,
          source='SIMULATION', computed_at=now()`,
        [s.id, windowStart, windowEnd, mean, median, p['simulation.confidence'], state, validUntil, this.activeRunId],
      );
      written++;
    }
    await this.db.query(
      `UPDATE simulation_runs SET last_tick_at=now(), segments_written=segments_written+$1 WHERE id=$2`,
      [written, this.activeRunId],
    );
  }
}
