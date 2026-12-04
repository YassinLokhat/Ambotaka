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
import { FeedbackModule } from '../src/modules/feedback/feedback.module';
import { FeedbackService } from '../src/modules/feedback/feedback.service';

// Test d'intégration : nécessite PostgreSQL (migrations appliquées) via DATABASE_URL.
const d = process.env.DATABASE_URL ? describe : describe.skip;

d('Retours utilisateurs (PostgreSQL)', () => {
  let app: INestApplication;
  let db: DatabaseService;
  let params: ParametersService;

  const post = (installation: string | null, body: object) => {
    const r = request(app.getHttpServer()).post('/feedback');
    if (installation) r.set('x-installation-id', installation);
    return r.send(body);
  };
  const setParam = async (key: string, value: string) => {
    await db.query('UPDATE system_parameters SET value=$2 WHERE key=$1', [key, value]);
  };

  beforeAll(async () => {
    const mod = await Test.createTestingModule({
      imports: [ConfigModule.forRoot({ isGlobal: true, load: [configuration] }), DatabaseModule, ParametersModule, FeedbackModule],
    }).compile();
    app = mod.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
    app.useGlobalFilters(new AllExceptionsFilter());
    await app.init();
    db = app.get(DatabaseService);
    params = app.get(ParametersService);
  });

  beforeEach(async () => {
    await db.query('TRUNCATE user_feedback, feedback_rate_events, driver_installations CASCADE');
    await db.query("UPDATE system_parameters SET value='5' WHERE key='feedback.maxPerWindow'");
    await db.query("UPDATE system_parameters SET value='20' WHERE key='feedback.maxPerIpPerWindow'");
    await db.query("UPDATE system_parameters SET value='60' WHERE key='feedback.windowMinutes'");
    await db.query("UPDATE system_parameters SET value='2000' WHERE key='feedback.maxDescriptionLength'");
    await db.query("UPDATE system_parameters SET value='365' WHERE key='feedback.retentionDays'");
    params.invalidate();
  });

  afterAll(() => app.close());

  it('enregistre un retour minimal sans identifiant, IP ni coordonnées (RM-66.2/66.4)', async () => {
    const installation = randomUUID();
    const res = await post(installation, {
      category: 'NAVIGATION', description: '  Le guidage a annoncé un virage trop tard.  ',
    }).expect(201);
    expect(res.body.feedback).toMatchObject({ category: 'NAVIGATION', status: 'NOUVEAU' });
    expect(res.body.feedback.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(res.body.feedback.createdAt).toBeTruthy();

    const row = (await db.query('SELECT * FROM user_feedback')).rows[0];
    expect(row.description).toBe('Le guidage a annoncé un virage trop tard.');
    const columns = (await db.query(
      `SELECT column_name FROM information_schema.columns WHERE table_name='user_feedback'`)).rows.map((r) => r.column_name);
    expect(columns).not.toEqual(expect.arrayContaining(['installation_id', 'ip', 'latitude', 'longitude']));

    const events = (await db.query('SELECT subject_hash FROM feedback_rate_events')).rows;
    expect(events).toHaveLength(2);
    for (const event of events) expect(event.subject_hash).toMatch(/^[a-f0-9]{64}$/);
    expect(events.map((e) => e.subject_hash)).not.toContain(installation);
  });

  it('applique AUTRE par défaut quand la catégorie est omise', async () => {
    await post(randomUUID(), { description: 'Le formulaire ne répond pas quand je tourne le téléphone.' }).expect(201);
    const row = (await db.query('SELECT category FROM user_feedback')).rows[0];
    expect(row.category).toBe('AUTRE');
  });

  it('exige l’identifiant d’installation et refuse les champs non prévus', async () => {
    await post(null, { description: 'Un problème sans identifiant.' }).expect(401);
    await post(randomUUID(), { description: 'abc' }).expect(400);
    await post(randomUUID(), { description: 'Description valide.', email: 'conducteur@example.test' }).expect(400);
    await post(randomUUID(), { description: 'Description valide.', lat: -18.9, lon: 47.5 }).expect(400);
  });

  it('limite la taille de la description côté serveur (RM-66.6)', async () => {
    await setParam('feedback.maxDescriptionLength', '20');
    params.invalidate();
    const res = await post(randomUUID(), { description: 'a'.repeat(21) }).expect(422);
    expect(res.body.code).toBe('FEEDBACK_DESCRIPTION_INVALID');
  });

  it('limite les soumissions par installation et par IP (RM-66.7)', async () => {
    await setParam('feedback.maxPerWindow', '2');
    params.invalidate();
    const a = randomUUID();
    await post(a, { description: 'Premier retour valide.' }).expect(201);
    await post(a, { description: 'Deuxième retour valide.' }).expect(201);
    const limited = await post(a, { description: 'Troisième retour valide.' }).expect(429);
    expect(limited.body.code).toBe('FEEDBACK_RATE_LIMITED');
    await post(randomUUID(), { description: 'Une autre installation reste autorisée.' }).expect(201);

    await db.query('TRUNCATE feedback_rate_events');
    await setParam('feedback.maxPerWindow', '100');
    await setParam('feedback.maxPerIpPerWindow', '2');
    params.invalidate();
    await post(randomUUID(), { description: 'Premier retour depuis cette IP.' }).expect(201);
    await post(randomUUID(), { description: 'Deuxième retour depuis cette IP.' }).expect(201);
    const ipLimited = await post(randomUUID(), { description: 'Troisième retour depuis cette IP.' }).expect(429);
    expect(ipLimited.body.code).toBe('FEEDBACK_RATE_LIMITED');
  });

  it('purge les retours et les traces de quota au-delà de la conservation (RM-66.8)', async () => {
    await setParam('feedback.retentionDays', '30');
    params.invalidate();
    await db.query(
      `INSERT INTO user_feedback (category, description, created_at)
       VALUES ('AUTRE', 'Ancien retour à purger.', now() - interval '31 days')`);
    const recent = (await db.query(
      `INSERT INTO user_feedback (category, description) VALUES ('AUTRE', 'Retour récent à conserver.') RETURNING id`)).rows[0].id;
    await db.query(`INSERT INTO feedback_rate_events (subject_hash, at) VALUES ('ancien', now() - interval '3 days')`);

    const result = await app.get(FeedbackService).cleanupExpired();
    expect(result.feedbackDeleted).toBe(1);
    expect(result.rateEventsDeleted).toBe(1);
    const rows = (await db.query('SELECT id FROM user_feedback')).rows;
    expect(rows.map((r) => r.id)).toEqual([recent]);
  });
});
