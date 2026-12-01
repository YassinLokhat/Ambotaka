ALTER TABLE route_recommendations
  ADD COLUMN current_route_hash text,
  ADD COLUMN current_route_provider_id text,
  ADD COLUMN proposed_route_provider_id text,
  ADD COLUMN new_session_id text,
  ADD COLUMN last_checked_at timestamptz,
  ADD COLUMN recalc_count integer NOT NULL DEFAULT 0;

UPDATE system_parameters SET value='300' WHERE key='reco.minGainSeconds';
UPDATE system_parameters SET value='0' WHERE key='reco.minGainRatio';
UPDATE system_parameters SET value='0.6' WHERE key='reco.minTrafficConfidence';
UPDATE system_parameters SET value='360' WHERE key='reco.ttlSeconds';

INSERT INTO system_parameters (key, value, description) VALUES
 ('reco.incidentsEnabled', '0', 'Lot MVP: penalites d incidents desactivees'),
 ('reco.recalcSeconds', '300', 'Intervalle serveur entre deux recalculs de recommandation')
ON CONFLICT (key) DO UPDATE SET value=EXCLUDED.value;
