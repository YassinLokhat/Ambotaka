import {
  HttpException, HttpStatus, Injectable, Logger, OnModuleDestroy, OnModuleInit, UnprocessableEntityException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DatabaseService } from '../../shared/database/database.service';
import { ParametersService } from '../../shared/parameters/parameters.service';
import { CreateFeedbackDto } from './dto/feedback.dto';
import {
  clampInt, DEFAULT_FEEDBACK_CATEGORY, feedbackSubjectHash, MIN_FEEDBACK_DESCRIPTION, normalizeFeedbackDescription,
} from './feedback-logic';

const RATE_EVENT_TTL = `2 days`;
const CLEANUP_INTERVAL_MS = 6 * 60 * 60_000;

const toReceipt = (r: any) => ({
  id: r.id, category: r.category, status: r.status, createdAt: r.created_at,
});

/**
 * RM-65/RM-66 : API publique de retours. Le contenu est volontairement minimal et le quota
 * repose sur des empreintes afin de ne pas conserver d'identifiant dans le retour.
 */
@Injectable()
export class FeedbackService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger('Feedback');
  private timer?: NodeJS.Timeout;
  private startupTimer?: NodeJS.Timeout;

  constructor(
    private readonly db: DatabaseService,
    private readonly params: ParametersService,
    private readonly config: ConfigService,
  ) {}

  onModuleInit() {
    // Pas de purge automatique dans les tests : elle est déclenchée explicitement.
    if (this.config.get<string>('nodeEnv') === 'test') return;
    this.startupTimer = setTimeout(() => this.cleanupExpired().catch((e) => {
      this.logger.error(`Purge des retours impossible : ${(e as Error).message}`);
    }), 30_000);
    this.timer = setInterval(() => this.cleanupExpired().catch((e) => {
      this.logger.error(`Purge des retours impossible : ${(e as Error).message}`);
    }), CLEANUP_INTERVAL_MS);
    this.startupTimer.unref();
    this.timer.unref();
  }

  onModuleDestroy() {
    if (this.startupTimer) clearTimeout(this.startupTimer);
    if (this.timer) clearInterval(this.timer);
  }

  async create(installationId: string, ip: string | undefined, dto: CreateFeedbackDto) {
    const p = await this.params.get();
    const description = normalizeFeedbackDescription(dto.description);
    const maxLength = clampInt(p['feedback.maxDescriptionLength'], MIN_FEEDBACK_DESCRIPTION, 5000);
    if (description.length < MIN_FEEDBACK_DESCRIPTION || description.length > maxLength) {
      throw new UnprocessableEntityException({
        code: 'FEEDBACK_DESCRIPTION_INVALID',
        message: `La description doit contenir entre ${MIN_FEEDBACK_DESCRIPTION} et ${maxLength} caractères.`,
      });
    }

    const category = dto.category ?? DEFAULT_FEEDBACK_CATEGORY;
    const windowMinutes = clampInt(p['feedback.windowMinutes'], 1, 24 * 60);
    const perInstallation = clampInt(p['feedback.maxPerWindow'], 1, 100);
    const perIp = clampInt(p['feedback.maxPerIpPerWindow'], 1, 1000);
    const installationHash = feedbackSubjectHash('installation', installationId);
    const subjects = [installationHash];
    const limits = [{ hash: installationHash, max: perInstallation }];
    if (ip) {
      const ipHash = feedbackSubjectHash('ip', ip);
      subjects.push(ipHash);
      limits.push({ hash: ipHash, max: perIp });
    }

    const client = await this.db.pool.connect();
    try {
      await client.query('BEGIN');
      // Sérialise les envois d'une même installation puis d'une même IP : le quota ne peut pas
      // être contourné par des requêtes simultanées.
      for (const subject of subjects) {
        await client.query('SELECT pg_advisory_xact_lock(hashtext($1))', [subject]);
      }
      const counts = await client.query<{ subject_hash: string; n: number }>(
        `SELECT subject_hash, count(*)::int AS n FROM feedback_rate_events
         WHERE subject_hash = ANY($1::text[]) AND at > now() - make_interval(mins => $2)
         GROUP BY subject_hash`, [subjects, windowMinutes]);
      const used = new Map(counts.rows.map((r) => [r.subject_hash, r.n]));
      if (limits.some((l) => (used.get(l.hash) ?? 0) >= l.max)) {
        throw new HttpException({
          code: 'FEEDBACK_RATE_LIMITED',
          message: 'Trop de retours récents. Réessayez dans un moment.',
        }, HttpStatus.TOO_MANY_REQUESTS);
      }
      await client.query('INSERT INTO feedback_rate_events (subject_hash) SELECT unnest($1::text[])', [subjects]);
      const { rows } = await client.query(
        `INSERT INTO user_feedback (category, description) VALUES ($1, $2)
         RETURNING id, category, status, created_at`, [category, description]);
      await client.query('COMMIT');
      return { feedback: toReceipt(rows[0]) };
    } catch (e) {
      await client.query('ROLLBACK').catch(() => undefined);
      throw e;
    } finally {
      client.release();
    }
  }

  /** RM-66.8 : politique de conservation côté serveur, appliquée automatiquement. */
  async cleanupExpired() {
    const p = await this.params.get();
    const retentionDays = clampInt(p['feedback.retentionDays'], 1, 3650);
    const [feedback, rates] = await Promise.all([
      this.db.query('DELETE FROM user_feedback WHERE created_at < now() - make_interval(days => $1)', [retentionDays]),
      this.db.query(`DELETE FROM feedback_rate_events WHERE at < now() - interval '${RATE_EVENT_TTL}'`),
    ]);
    return { feedbackDeleted: feedback.rowCount ?? 0, rateEventsDeleted: rates.rowCount ?? 0 };
  }
}
