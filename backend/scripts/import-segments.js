// Import a GeoJSON road network into road_segments, splitting long ways for precise matching.
// Usage: node scripts/import-segments.js roads.geojson [maxLenMeters=150]
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { Client } = require('pg');
const databaseUrl = require('./database-url');

const FREE_FLOW = {
  motorway: 90, motorway_link: 90, trunk: 70, trunk_link: 70, primary: 50, primary_link: 50,
  secondary: 40, secondary_link: 40, tertiary: 35, tertiary_link: 35, unclassified: 30,
  residential: 25, living_street: 15, service: 15,
};
const BATCH_SIZE = 100;

async function main() {
  const [file, maxLenArg] = process.argv.slice(2);
  if (!file) throw new Error('Usage: node scripts/import-segments.js roads.geojson [maxLenMeters=150]');
  const maxLen = Number(maxLenArg) || 150;
  if (!Number.isFinite(maxLen) || maxLen <= 0) throw new Error('maxLen doit être supérieur à zéro.');

  const contents = fs.readFileSync(file);
  const checksum = crypto.createHash('sha256').update(contents).digest('hex');
  const collection = JSON.parse(contents.toString('utf8'));
  if (!Array.isArray(collection.features)) throw new Error('GeoJSON invalide : features doit être un tableau.');

  const client = new Client({ connectionString: databaseUrl() });
  await client.connect();
  let inTransaction = false;
  try {
    await client.query('BEGIN');
    inTransaction = true;
    await client.query(`CREATE TABLE IF NOT EXISTS osm_network_imports (
      checksum text PRIMARY KEY, source_name text NOT NULL, ways_processed integer NOT NULL,
      segments_inserted integer NOT NULL, completed_at timestamptz NOT NULL DEFAULT now()
    )`);
    await client.query("SELECT pg_advisory_xact_lock(hashtext('roadpulse_osm_network_import'))");

    const previous = await client.query(
      'SELECT checksum,segments_inserted FROM osm_network_imports ORDER BY completed_at DESC LIMIT 1',
    );
    if (previous.rowCount && previous.rows[0].checksum === checksum) {
      await client.query('COMMIT');
      inTransaction = false;
      console.log(`Ce fichier OSM a déjà été importé (${previous.rows[0].segments_inserted} segments).`);
      return;
    }
    if (previous.rowCount) {
      throw new Error('Un autre extrait OSM est déjà importé. Refus de remplacer ou mélanger le réseau automatiquement.');
    }

    const features = collection.features;
    const ways = features.filter((feature) =>
      ['LineString', 'MultiLineString'].includes(feature.geometry?.type) &&
      FREE_FLOW[feature.properties?.highway] !== undefined,
    ).length;
    if (!ways) throw new Error('Aucune voie carrossable prise en charge trouvée dans le GeoJSON.');
    let inserted = 0;

    for (let offset = 0; offset < features.length; offset += BATCH_SIZE) {
      const batch = features.slice(offset, offset + BATCH_SIZE);
      const result = await client.query(
        `WITH features AS (
           SELECT item, ordinality
           FROM jsonb_array_elements($1::jsonb) WITH ORDINALITY AS x(item, ordinality)
           WHERE item->'geometry'->>'type' IN ('LineString','MultiLineString')
             AND item->'properties'->>'highway' IN
               ('motorway','motorway_link','trunk','trunk_link','primary','primary_link',
                'secondary','secondary_link','tertiary','tertiary_link','unclassified',
                'residential','living_street','service')
         ), lines AS (
           SELECT COALESCE(item->'properties'->>'@id', item->'properties'->>'id', 'f'||ordinality) AS ext,
                  item->'properties'->>'name' AS name,
                  COALESCE(item->'properties'->>'oneway','') IN ('yes','1','true') AS oneway,
                  item->'properties'->>'highway' AS highway,
                  dumped.path AS line_path, dumped.geom AS geom
           FROM features
           CROSS JOIN LATERAL ST_Dump(
             ST_SetSRID(ST_GeomFromGeoJSON((item->'geometry')::text),4326)
           ) AS dumped
         ), split AS (
           SELECT *, GREATEST(1,ceil(ST_Length(geom::geography)/$2))::int AS parts
           FROM lines WHERE ST_GeometryType(geom)='ST_LineString' AND ST_NPoints(geom)>=2
         )
         INSERT INTO road_segments (external_id,name,length_m,geom,oneway,free_flow_kph)
         SELECT ext||':'||COALESCE(array_to_string(line_path,':'),'')||':'||n,
                name,ST_Length(piece::geography),piece,oneway,
                CASE highway
                  WHEN 'motorway' THEN 90 WHEN 'motorway_link' THEN 90
                  WHEN 'trunk' THEN 70 WHEN 'trunk_link' THEN 70
                  WHEN 'primary' THEN 50 WHEN 'primary_link' THEN 50
                  WHEN 'secondary' THEN 40 WHEN 'secondary_link' THEN 40
                  WHEN 'tertiary' THEN 35 WHEN 'tertiary_link' THEN 35
                  WHEN 'unclassified' THEN 30 WHEN 'residential' THEN 25
                  WHEN 'living_street' THEN 15 WHEN 'service' THEN 15
                END
         FROM split
         CROSS JOIN LATERAL generate_series(0,parts-1) AS n
         CROSS JOIN LATERAL (
           SELECT ST_LineSubstring(geom,n::float8/parts,(n+1)::float8/parts) AS piece
         ) AS part
         ON CONFLICT (external_id) DO NOTHING
         RETURNING id`,
        [JSON.stringify(batch), maxLen],
      );
      inserted += result.rowCount ?? 0;
      console.log(`Voies traitées : ${Math.min(offset + batch.length, features.length)}/${features.length}`);
    }

    await client.query(
      'INSERT INTO osm_network_imports (checksum,source_name,ways_processed,segments_inserted) VALUES ($1,$2,$3,$4)',
      [checksum, path.basename(file), ways, inserted],
    );
    await client.query('COMMIT');
    inTransaction = false;
    console.log(`${ways} voies traitées, ${inserted} segments insérés.`);
  } catch (error) {
    if (inTransaction) await client.query('ROLLBACK');
    throw error;
  } finally {
    await client.end();
  }
}

main().catch((error) => {
  console.error(`Import OSM échoué : ${error.message}`);
  process.exitCode = 1;
});
