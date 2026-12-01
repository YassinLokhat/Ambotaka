const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');
const { createReadStream, createWriteStream } = require('fs');
const { Transform } = require('stream');
const { pipeline } = require('stream/promises');
const { DeleteObjectsCommand, ListObjectsV2Command, S3Client } = require('@aws-sdk/client-s3');
const { Upload } = require('@aws-sdk/lib-storage');
const { Client } = require('pg');
const databaseUrl = require('./database-url');

const required = [
  'DATABASE_URL', 'BACKUP_S3_BUCKET', 'BACKUP_S3_REGION',
  'BACKUP_S3_ACCESS_KEY_ID', 'BACKUP_S3_SECRET_ACCESS_KEY', 'BACKUP_ENCRYPTION_KEY',
];

function requiredEnv(name) {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`${name} est requis.`);
  return value;
}

function encryptionKey() {
  const value = requiredEnv('BACKUP_ENCRYPTION_KEY');
  const key = Buffer.from(value, 'base64');
  if (key.length !== 32 || key.toString('base64').replace(/=+$/, '') !== value.replace(/=+$/, '')) {
    throw new Error('BACKUP_ENCRYPTION_KEY doit être une clé aléatoire de 32 octets encodée en Base64.');
  }
  return key;
}

function pgPassEscape(value) {
  return String(value).replace(/\\/g, '\\\\').replace(/:/g, '\\:');
}

function run(program, args, env) {
  return new Promise((resolve, reject) => {
    const child = spawn(program, args, { env, stdio: ['ignore', 'ignore', 'pipe'] });
    let stderr = '';
    child.stderr.setEncoding('utf8');
    child.stderr.on('data', (chunk) => { stderr += chunk; });
    child.on('error', (error) => reject(new Error(`${program} n'a pas pu démarrer : ${error.message}`)));
    child.on('close', (code) => {
      if (code === 0) return resolve();
      reject(new Error(`${program} a échoué (${code ?? 'signal'}): ${stderr.trim().slice(-2000)}`));
    });
  });
}

function postgresConfig(connectionString, passFile) {
  const url = new URL(connectionString);
  if (!['postgres:', 'postgresql:'].includes(url.protocol)) throw new Error('DATABASE_URL doit être une URL PostgreSQL.');
  const database = decodeURIComponent(url.pathname.replace(/^\/+/, ''));
  if (!url.hostname || !database || !url.username) throw new Error('DATABASE_URL ne contient pas les paramètres PostgreSQL requis.');
  const port = url.port || '5432';
  fs.writeFileSync(
    passFile,
    `${pgPassEscape(url.hostname)}:${pgPassEscape(port)}:${pgPassEscape(database)}:${pgPassEscape(decodeURIComponent(url.username))}:${pgPassEscape(decodeURIComponent(url.password))}\n`,
    { mode: 0o600 },
  );
  fs.chmodSync(passFile, 0o600);
  return {
    args: ['--host', url.hostname, '--port', port, '--username', decodeURIComponent(url.username), '--dbname', database],
    env: { ...process.env, PGPASSFILE: passFile, PGSSLMODE: url.searchParams.get('sslmode') || 'require' },
  };
}

class EncryptedBackupStream extends Transform {
  constructor(key) {
    super();
    this.iv = crypto.randomBytes(12);
    this.cipher = crypto.createCipheriv('aes-256-gcm', key, this.iv);
    this.headerSent = false;
  }

  _transform(chunk, encoding, callback) {
    if (!this.headerSent) {
      this.push(Buffer.concat([Buffer.from('RPB1'), this.iv]));
      this.headerSent = true;
    }
    try {
      this.push(this.cipher.update(chunk));
      callback();
    } catch (error) {
      callback(error);
    }
  }

  _flush(callback) {
    try {
      if (!this.headerSent) this.push(Buffer.concat([Buffer.from('RPB1'), this.iv]));
      this.push(this.cipher.final());
      this.push(this.cipher.getAuthTag());
      callback();
    } catch (error) {
      callback(error);
    }
  }
}

async function pruneOldBackups(s3, bucket, prefix, keepDays, currentKey) {
  const cutoff = Date.now() - keepDays * 24 * 60 * 60 * 1000;
  let continuationToken;
  let deleted = 0;
  do {
    const page = await s3.send(new ListObjectsV2Command({
      Bucket: bucket, Prefix: prefix, ContinuationToken: continuationToken,
    }));
    const expired = (page.Contents || [])
      .filter((object) => object.Key !== currentKey && object.LastModified && object.LastModified.getTime() < cutoff)
      .map((object) => ({ Key: object.Key }));
    for (let i = 0; i < expired.length; i += 1000) {
      const result = await s3.send(new DeleteObjectsCommand({
        Bucket: bucket, Delete: { Objects: expired.slice(i, i + 1000), Quiet: true },
      }));
      if (result.Errors?.length) throw new Error(`Impossible de supprimer ${result.Errors.length} anciennes sauvegardes.`);
      deleted += expired.slice(i, i + 1000).length;
    }
    continuationToken = page.IsTruncated ? page.NextContinuationToken : undefined;
  } while (continuationToken);
  return deleted;
}

async function assertDatabaseReady() {
  const client = new Client({ connectionString: databaseUrl() });
  try {
    await client.connect();
    const migrations = await client.query('SELECT name FROM schema_migrations');
    const latestMigration = fs.readdirSync(path.join(__dirname, '..', 'migrations'))
      .filter((name) => name.endsWith('.sql')).sort().at(-1);
    if (!latestMigration || !migrations.rows.some((row) => row.name === latestMigration)) {
      throw new Error('Les migrations applicatives ne sont pas toutes appliquées; sauvegarde annulée.');
    }
    const postgis = await client.query(
      "SELECT 1 FROM pg_extension WHERE extname='postgis'",
    );
    if (!postgis.rowCount) throw new Error('PostGIS est absent; sauvegarde annulée.');
  } finally {
    await client.end();
  }
}

async function main() {
  for (const name of required) requiredEnv(name);
  const key = encryptionKey();
  const bucket = process.env.BACKUP_S3_BUCKET.trim();
  const region = process.env.BACKUP_S3_REGION.trim();
  const prefix = (process.env.BACKUP_S3_PREFIX || 'roadpulse/postgres/').replace(/^\/+/, '').replace(/\/?$/, '/');
  const keepDays = Number(process.env.BACKUP_KEEP_DAYS || 14);
  if (!Number.isInteger(keepDays) || keepDays < 1) throw new Error('BACKUP_KEEP_DAYS doit être un entier positif.');
  const endpoint = process.env.BACKUP_S3_ENDPOINT?.trim() || undefined;
  const accessKeyId = requiredEnv('BACKUP_S3_ACCESS_KEY_ID');
  const secretAccessKey = requiredEnv('BACKUP_S3_SECRET_ACCESS_KEY');
  const s3 = new S3Client({
    region,
    endpoint,
    forcePathStyle: Boolean(endpoint),
    credentials: { accessKeyId, secretAccessKey },
  });

  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'roadpulse-backup-'));
  const passFile = path.join(tempDir, '.pgpass');
  const dumpFile = path.join(tempDir, 'database.dump');
  const encryptedFile = path.join(tempDir, 'database.dump.rpb');
  try {
    await assertDatabaseReady();
    const pg = postgresConfig(process.env.DATABASE_URL, passFile);
    console.log('Création de la sauvegarde PostgreSQL…');
    await run('pg_dump', [
      ...pg.args, '--format=custom', '--no-owner', '--no-acl', '--file', dumpFile,
    ], pg.env);
    await run('pg_restore', ['--list', dumpFile], pg.env);

    await pipeline(
      createReadStream(dumpFile),
      new EncryptedBackupStream(key),
      createWriteStream(encryptedFile, { mode: 0o600 }),
    );
    fs.unlinkSync(dumpFile);

    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const objectKey = `${prefix}${stamp}-${crypto.randomUUID()}.dump.rpb`;
    const upload = new Upload({
      client: s3,
      params: {
        Bucket: bucket,
        Key: objectKey,
        Body: createReadStream(encryptedFile),
        ContentLength: fs.statSync(encryptedFile).size,
        ContentType: 'application/octet-stream',
        Metadata: { format: 'roadpulse-rpb1-aes-256-gcm' },
      },
      queueSize: 2,
      partSize: 8 * 1024 * 1024,
      leavePartsOnError: false,
    });
    await upload.done();
    console.log(`Sauvegarde chiffrée téléversée : s3://${bucket}/${objectKey}`);

    const deleted = await pruneOldBackups(s3, bucket, prefix, keepDays, objectKey);
    console.log(`Rétention ${keepDays} jours appliquée; ${deleted} ancienne(s) sauvegarde(s) supprimée(s).`);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
    s3.destroy();
  }
}

main().catch((error) => {
  console.error(`Sauvegarde échouée : ${error.message}`);
  process.exitCode = 1;
});
