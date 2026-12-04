import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { DatabaseService } from '../../shared/database/database.service';
import { AdminPrincipal } from './admin-auth.service';
import { AuditService } from './audit.service';

const feedbackView = (r: any) => ({
  id: r.id, category: r.category, description: r.description, status: r.status,
  createdAt: r.created_at, updatedAt: r.updated_at,
  statusUpdatedAt: r.status_updated_at, statusUpdatedBy: r.status_updated_by,
});

@Injectable()
export class AdminOpsService {
  constructor(private readonly db: DatabaseService, private readonly audit: AuditService) {}

  /** Incidents communautaires : contenu public (aucune donnée personnelle, pas d'identifiant de déclarant). */
  async listCommunityIncidents(status?: string, limit = 100) {
    const { rows } = await this.db.query(
      `SELECT id, type, description, status, ST_Y(geom) AS latitude, ST_X(geom) AS longitude, confidence,
              reporter_count, confirmation_count, contestation_count, started_at, ended_at, expires_at, updated_at
       FROM incidents WHERE ($1::text IS NULL OR status = $1) ORDER BY updated_at DESC LIMIT $2`, [status ?? null, limit]);
    return { incidents: rows.map((r) => ({
      id: r.id, type: r.type, description: r.description, status: r.status, latitude: r.latitude, longitude: r.longitude,
      confidence: r.confidence, reporterCount: r.reporter_count, confirmationCount: r.confirmation_count,
      contestationCount: r.contestation_count, startedAt: r.started_at, endedAt: r.ended_at, expiresAt: r.expires_at, updatedAt: r.updated_at,
    })) };
  }

  async moderateIncident(by: AdminPrincipal, ip: string | undefined, id: string, action: 'RESOLVE' | 'EXPIRE') {
    const cur = (await this.db.query('SELECT status FROM incidents WHERE id=$1', [id])).rows[0];
    if (!cur) throw new NotFoundException({ code: 'INCIDENT_NOT_FOUND', message: 'Incident introuvable.' });
    if (['RESOLU', 'EXPIRE'].includes(cur.status)) throw new ConflictException({ code: 'INCIDENT_NOT_ACTIVE', message: 'Cet incident est déjà clos.' });
    const next = action === 'RESOLVE' ? 'RESOLU' : 'EXPIRE';
    await this.db.query(`UPDATE incidents SET status=$2, ended_at=now(), updated_at=now() WHERE id=$1`, [id, next]);
    await this.audit.log({ adminId: by.adminId, username: by.username, ip }, 'COMMUNITY_INCIDENT_MODERATED', `incident:${id}`, { from: cur.status, to: next });
    return { id, status: next };
  }

  /** RM-67 : retours utilisateurs, les plus récents d'abord, filtrables par catégorie et statut. */
  async listFeedback(category?: string, status?: string, limit = 100) {
    const [rows, counts] = await Promise.all([
      this.db.query(
        `SELECT f.id, f.category, f.description, f.status, f.created_at, f.updated_at,
                f.status_updated_at, u.username AS status_updated_by
         FROM user_feedback f
         LEFT JOIN admin_users u ON u.id = f.status_updated_by
         WHERE ($1::text IS NULL OR f.category = $1) AND ($2::text IS NULL OR f.status = $2)
         ORDER BY f.created_at DESC, f.id DESC LIMIT $3`,
        [category ?? null, status ?? null, Math.min(Math.max(limit, 1), 200)]),
      this.db.query(`SELECT status, count(*)::int AS n FROM user_feedback GROUP BY status`),
    ]);
    return {
      feedback: rows.rows.map(feedbackView),
      counts: Object.fromEntries(counts.rows.map((r) => [r.status, r.n])),
    };
  }

  /** RM-67.4/67.7 et RM-71 : chaque changement de statut est audité. */
  async updateFeedbackStatus(by: AdminPrincipal, ip: string | undefined, id: string, status: string) {
    const cur = (await this.db.query('SELECT status FROM user_feedback WHERE id=$1', [id])).rows[0];
    if (!cur) throw new NotFoundException({ code: 'FEEDBACK_NOT_FOUND', message: 'Retour introuvable.' });
    if (cur.status !== status) {
      await this.db.query(
        `UPDATE user_feedback SET status=$2, updated_at=now(), status_updated_at=now(), status_updated_by=$3
         WHERE id=$1`, [id, status, by.adminId]);
      await this.audit.log({ adminId: by.adminId, username: by.username, ip }, 'FEEDBACK_STATUS_UPDATED', `feedback:${id}`,
        { from: cur.status, to: status });
    }
    const row = (await this.db.query(
      `SELECT f.id, f.category, f.description, f.status, f.created_at, f.updated_at,
              f.status_updated_at, u.username AS status_updated_by
       FROM user_feedback f LEFT JOIN admin_users u ON u.id = f.status_updated_by WHERE f.id=$1`, [id])).rows[0];
    return { feedback: feedbackView(row) };
  }

  /** Vue agrégée uniquement : jamais de position individuelle (spec §14.2). Sépare réel et simulé. */
  async trafficSummary() {
    const states = await this.db.query(
      `SELECT state, count(*)::int AS n FROM (
         SELECT DISTINCT ON (segment_id, direction) state FROM traffic_statistics
         WHERE valid_until > now() AND simulated = false
         ORDER BY segment_id, direction, window_start DESC) x GROUP BY state`);
    const simStates = await this.db.query(
      `SELECT state, count(*)::int AS n FROM (
         SELECT DISTINCT ON (segment_id, direction) state FROM traffic_statistics
         WHERE valid_until > now() AND simulated = true
         ORDER BY segment_id, direction, window_start DESC) x GROUP BY state`);
    const misc = (await this.db.query(
      `SELECT (SELECT count(*)::int FROM road_segments) AS segments,
              (SELECT max(computed_at) FROM traffic_statistics WHERE simulated = false) AS last_computed,
              (SELECT max(computed_at) FROM traffic_statistics WHERE simulated = true) AS last_simulated,
              (SELECT count(*)::int FROM gps_observations WHERE received_at > now() - interval '1 hour') AS observations_last_hour,
              (SELECT count(DISTINCT installation_id)::int FROM gps_observations WHERE received_at > now() - interval '1 hour') AS contributors_last_hour`)).rows[0];
    const simRun = (await this.db.query(
      `SELECT id, scenario, status, started_at, last_tick_at, segments_written
       FROM simulation_runs ORDER BY started_at DESC LIMIT 1`)).rows[0];
    return {
      freshSegmentsByState: Object.fromEntries(states.rows.map((r) => [r.state, r.n])),
      simulatedSegmentsByState: Object.fromEntries(simStates.rows.map((r) => [r.state, r.n])),
      networkSegments: misc.segments, lastComputedAt: misc.last_computed, lastSimulatedAt: misc.last_simulated,
      observationsLastHour: misc.observations_last_hour, contributorsLastHour: misc.contributors_last_hour,
      simulation: simRun ? {
        id: simRun.id, scenario: simRun.scenario, status: simRun.status,
        startedAt: simRun.started_at, lastTickAt: simRun.last_tick_at, segmentsWritten: simRun.segments_written,
      } : null,
    };
  }

  /** Suppressions : comptes par statut + demandes bloquées (installation tronquée, pseudonyme). */
  async deletionsSummary(stuckHours: number) {
    const counts = await this.db.query('SELECT status, count(*)::int AS n FROM deletion_requests GROUP BY status');
    const stuck = await this.db.query(
      `SELECT id, left(installation_id::text, 8) AS installation, types, status, attempts, created_at
       FROM deletion_requests WHERE status <> 'CONFIRMEE' AND created_at < now() - make_interval(hours => $1)
       ORDER BY created_at LIMIT 50`, [stuckHours]);
    return {
      byStatus: Object.fromEntries(counts.rows.map((r) => [r.status, r.n])),
      stuck: stuck.rows.map((r) => ({ id: r.id, installation: r.installation, types: r.types, status: r.status, attempts: r.attempts, createdAt: r.created_at })),
    };
  }
}
