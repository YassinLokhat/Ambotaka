-- Lot 2b : profils historiques de trafic (RM-25 à RM-31).
-- Un profil est calculé à partir des seules statistiques RÉELLES (simulated = false).
-- Il ne contient aucune coordonnée GPS ni identifiant d'installation.

CREATE TABLE historical_profiles (
  id                        uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  segment_id                uuid NOT NULL REFERENCES road_segments(id) ON DELETE CASCADE,
  direction                 smallint NOT NULL,
  day_of_week               smallint NOT NULL CHECK (day_of_week BETWEEN 1 AND 7),
  slot                      text NOT NULL CHECK (slot IN ('T1','T2','T3','T4','T5','T6','T7','T8','T9','T10','T11','T12')),
  typical_duration_seconds  double precision NOT NULL CHECK (typical_duration_seconds > 0),
  typical_speed_kph         double precision NOT NULL CHECK (typical_speed_kph > 0),
  -- Nombre de fenêtres d'agrégation valides : chaque fenêtre fournit une durée de parcours observée.
  sample_count              integer NOT NULL CHECK (sample_count >= 0),
  -- Nombre total d'observations GPS derrière ces fenêtres (information d'exploitation).
  observation_count         integer NOT NULL CHECK (observation_count >= 0),
  distinct_days             integer NOT NULL CHECK (distinct_days >= 0),
  confidence                double precision NOT NULL CHECK (confidence >= 0 AND confidence <= 1),
  computed_at               timestamptz NOT NULL DEFAULT now(),
  window_days               integer NOT NULL CHECK (window_days > 0),
  CONSTRAINT historical_profiles_unique UNIQUE (segment_id, direction, day_of_week, slot)
);

CREATE INDEX historical_profiles_lookup ON historical_profiles (day_of_week, slot, confidence DESC, sample_count);
CREATE INDEX historical_profiles_segment ON historical_profiles (segment_id);

CREATE TABLE profile_recompute_runs (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  status            text NOT NULL DEFAULT 'RUNNING' CHECK (status IN ('RUNNING','OK','FAILED')),
  window_days       integer NOT NULL,
  started_at        timestamptz NOT NULL DEFAULT now(),
  finished_at       timestamptz,
  profiles_written  integer NOT NULL DEFAULT 0,
  error             text
);
CREATE INDEX profile_recompute_runs_started ON profile_recompute_runs (started_at DESC);

INSERT INTO system_parameters (key, value, description) VALUES
 ('profiles.enabled', '1', 'Active le calcul quotidien des profils historiques'),
 ('profiles.windowDays', '30', 'Fenêtre glissante de calcul des profils (jours)'),
 ('profiles.minSamples', '10', 'Fenêtres d''agrégation valides minimum pour un profil (RM-25)'),
 ('profiles.minConfidence', '0.6', 'Confiance minimale d''un profil exploitable (RM-25)'),
 ('profiles.fullDays', '4', 'Jours distincts pour une confiance de récurrence maximale'),
 ('profiles.recomputeHourLocal', '3', 'Heure locale du recalcul quotidien (0-23)'),
 ('profiles.utcOffsetMinutes', '180', 'Décalage UTC fixe d''Antananarivo (UTC+3, sans heure d''été)')
ON CONFLICT (key) DO NOTHING;

-- RM-24 : la confiance minimale d'un agrégat de trafic passe de 0,3 (valeur initiale) à 0,6.
UPDATE system_parameters SET value = '0.6' WHERE key = 'reco.minTrafficConfidence' AND value = '0.3';

INSERT INTO permissions (code, description) VALUES
 ('admin.traffic.write', 'Recalculer les profils historiques de trafic')
ON CONFLICT (code) DO NOTHING;

INSERT INTO role_permissions (role_id, permission_code)
SELECT r.id, 'admin.traffic.write' FROM roles r WHERE r.name IN ('SUPER_ADMIN','ADMIN')
ON CONFLICT DO NOTHING;
