// Import GeoJSON or GeoJSON Text Sequences into PostGIS, splitting long lines for matching.
// With no file argument, ROAD_NETWORK_FILE is used and existing road data is left untouched.
const fs = require('fs');
const path = require('path');
const readline = require('readline');
const zlib = require('zlib');
const { Readable } = require('stream');
const { Client } = require('pg');

const FREE_FLOW = {
  motorway: 90, trunk: 70, primary: 50, secondary: 40, tertiary: 35, unclassified: 30,
  residential: 25, living_street: 15, service: 15,
  motorway_link: 45, trunk_link: 40, primary_link: 35, secondary_link: 35, tertiary_link: 30,
  road: 20,
};
const BATCH_SIZE = 25;
const IMPORT_LOCK = 7_310_081;

async function openSource(source) {
  if (/^https?:\/\//i.test(source)) {
    const response = await fetch(source, { signal: AbortSignal.timeout(10 * 60 * 1000) });
    if (!response.ok || !response.body) {
      throw new Error(`Téléchargement du réseau OSM impossible (HTTP ${response.status}).`);
    }
    const input = Readable.fromWeb(response.body);
    return source.endsWith('.gz') ? input.pipe(zlib.createGunzip()) : input;
  }
  const input = fs.createReadStream(source);
  return source.endsWith('.gz') ? input.pipe(zlib.createGunzip()) : input;
}

function prepareFeature(feature, index) {
  if (!feature?.geometry || !['LineString', 'MultiLineString'].includes(feature.geometry.type)) return null;
  const properties = feature.properties || {};
  const highway = properties.highway;
  const speed = Number(properties.free_flow_kph ?? FREE_FLOW[highway]);
  return {
    ...feature,
    properties: {
      ...properties,
      '@id': String(properties['@id'] ?? properties.id ?? properties.osm_id ?? feature.id ?? `feature-${index}`),
      free_flow_kph: Number.isFinite(speed) && speed > 0 ? speed : null,
      oneway: ['yes', '1', 'true'].includes(String(properties.oneway)),
    },
  };
}

async function insertBatch(client, features, maxLen) {
  if (!features.length) return 0;
  const result = await client.query(
    `WITH features AS (
       SELECT value AS f, ordinality AS feature_index
       FROM jsonb_array_elements($1::jsonb) WITH ORDINALITY
     ), source AS (
       SELECT features.feature_index, features.f,
              COALESCE(features.f->'properties'->>'@id', 'feature-' || features.feature_index) AS external_id,
              features.f->'properties'->>'name' AS name,
              NULLIF(features.f->'properties'->>'free_flow_kph', 'null')::double precision AS free_flow_kph,
              COALESCE((features.f->'properties'->>'oneway')::boolean, false) AS oneway,
              ST_SetSRID(ST_GeomFromGeoJSON((features.f->'geometry')::text), 4326) AS geom
       FROM features
     ), lines AS (
       SELECT source.*, row_number() OVER (PARTITION BY external_id ORDER BY feature_index, dump.path) AS line_index,
              dump.geom AS line
       FROM source
       CROSS JOIN LATERAL ST_Dump(source.geom) AS dump
       WHERE GeometryType(dump.geom) = 'LINESTRING'
     ), split AS (
       SELECT lines.*, GREATEST(1, ceil(ST_Length(line::geography) / $2))::int AS parts
       FROM lines
       WHERE ST_Length(line::geography) > 0
     )
     INSERT INTO road_segments (external_id, name, length_m, geom, oneway, free_flow_kph)
     SELECT split.external_id || ':' || split.line_index || ':' || part,
            split.name, ST_Length(segment.geom::geography), segment.geom, split.oneway, split.free_flow_kph
     FROM split
     CROSS JOIN LATERAL generate_series(0, split.parts - 1) AS part
     CROSS JOIN LATERAL (
       SELECT ST_LineSubstring(split.line, part::float8 / split.parts, (part + 1)::float8 / split.parts) AS geom
     ) AS segment
     ON CONFLICT (external_id) DO NOTHING`,
    [JSON.stringify(features), maxLen],
  );
  return result.rowCount ?? 0;
}

async function importStream(client, source, maxLen) {
  if (!/^https?:\/\//i.test(source) && source.endsWith('.geojson') && !source.endsWith('.geojsonseq')) {
    const collection = JSON.parse(fs.readFileSync(source, 'utf8'));
    const features = collection.features;
    if (!Array.isArray(features)) throw new Error('Le fichier GeoJSON ne contient pas de tableau features.');
    let segmentsInserted = 0;
    for (let offset = 0; offset < features.length; offset += BATCH_SIZE) {
      const batch = features.slice(offset, offset + BATCH_SIZE)
        .map((feature, index) => prepareFeature(feature, offset + index))
        .filter(Boolean);
      segmentsInserted += await insertBatch(client, batch, maxLen);
      console.log(`${Math.min(offset + BATCH_SIZE, features.length)} voies lues, ${segmentsInserted} tronçons créés…`);
    }
    if (!features.length || !segmentsInserted) {
      throw new Error('Le fichier OSM ne contient aucun tronçon routier importable.');
    }
    return { featuresRead: features.length, segmentsInserted };
  }

  const input = await openSource(source);
  if (!input) return null;
  const lines = readline.createInterface({ input, crlfDelay: Infinity });
  let batch = [], featuresRead = 0, segmentsInserted = 0;
  for await (const rawLine of lines) {
    const line = rawLine.replace(/^\u001e/, '').trim();
    if (!line) continue;
    const feature = prepareFeature(JSON.parse(line), featuresRead);
    featuresRead++;
    if (!feature) continue;
    batch.push(feature);
    if (batch.length === BATCH_SIZE) {
      segmentsInserted += await insertBatch(client, batch, maxLen);
      batch = [];
      console.log(`${featuresRead} voies lues, ${segmentsInserted} tronçons créés…`);
    }
  }
  segmentsInserted += await insertBatch(client, batch, maxLen);
  if (!featuresRead || !segmentsInserted) {
    throw new Error('Le fichier OSM ne contient aucun tronçon routier importable.');
  }
  return { featuresRead, segmentsInserted };
}

(async () => {
  const [file, maxLenArg] = process.argv.slice(2);
  const source = file || process.env.ROAD_NETWORK_FILE || path.join(__dirname, '../data/antananarivo-roads.geojsonseq.gz');
  const maxLen = Number(maxLenArg) || 150;

  const client = new Client({
    connectionString: process.env.DATABASE_URL || 'postgres://ambotaka:ambotaka@localhost:5432/ambotaka',
    connectionTimeoutMillis: 30_000,
    options: '-c search_path=public,extensions',
  });
  await client.connect();
  let transaction = false;
  let lockAcquired = false;
  try {
    await client.query('SELECT pg_advisory_lock($1)', [IMPORT_LOCK]);
    lockAcquired = true;
    const existing = Number((await client.query(
      `SELECT count(*)::int AS count FROM road_segments
       WHERE free_flow_kph > 0
         AND ST_DWithin(geom::geography, ST_SetSRID(ST_MakePoint(47.5215,-18.9085),4326)::geography, 12000)`,
    )).rows[0].count);
    if (existing > 0) {
      console.log(`Réseau routier déjà présent autour d’Antananarivo (${existing} tronçons exploitables) ; import ignoré.`);
      return;
    }
    if (!/^https?:\/\//i.test(source) && !fs.existsSync(source)) {
      throw new Error(`Fichier réseau routier introuvable : ${source}`);
    }

    console.log(`Import initial du réseau routier depuis ${source}…`);
    await client.query('BEGIN');
    transaction = true;
    const result = await importStream(client, source, maxLen);
    if (!result) {
      await client.query('ROLLBACK');
      transaction = false;
      return;
    }
    await client.query('COMMIT');
    transaction = false;
    console.log(`Réseau OSM importé : ${result.featuresRead} voies lues, ${result.segmentsInserted} tronçons créés.`);
  } finally {
    try {
      if (transaction) await client.query('ROLLBACK');
    } finally {
      try {
        if (lockAcquired) await client.query('SELECT pg_advisory_unlock($1)', [IMPORT_LOCK]);
      } finally {
        await client.end();
      }
    }
  }
})().catch((error) => {
  console.error(`Échec de l’import du réseau routier : ${error.message}`);
  process.exitCode = 1;
});
