-- Lot 1 : simulation de trafic pour la démonstration. Les agrégats simulés vivent dans la même table
-- que les agrégats réels, mais portent `simulated = true` et un identifiant de run. Le pipeline réel reste intact.
ALTER TABLE traffic_statistics
  ADD COLUMN simulated boolean NOT NULL DEFAULT false,
  ADD COLUMN simulation_run_id uuid;

CREATE TABLE simulation_runs (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  scenario          text NOT NULL,
  seed              bigint NOT NULL,
  config            jsonb NOT NULL DEFAULT '{}'::jsonb,
  status            text NOT NULL DEFAULT 'RUNNING' CHECK (status IN ('RUNNING','STOPPED','INTERROMPU')),
  started_at        timestamptz NOT NULL DEFAULT now(),
  stopped_at        timestamptz,
  last_tick_at      timestamptz,
  segments_written  integer NOT NULL DEFAULT 0,
  created_by        uuid REFERENCES admin_users(id) ON DELETE SET NULL
);

ALTER TABLE traffic_statistics
  ADD CONSTRAINT traffic_stats_simulation_run_fk
  FOREIGN KEY (simulation_run_id) REFERENCES simulation_runs(id) ON DELETE SET NULL;

CREATE INDEX traffic_stats_simulated_valid ON traffic_statistics (simulated, valid_until);
CREATE INDEX traffic_stats_simulation_run ON traffic_statistics (simulation_run_id);
CREATE INDEX simulation_runs_status ON simulation_runs (status, started_at DESC);

INSERT INTO system_parameters (key, value, description) VALUES
 ('simulation.enabled', '0', 'Active le module de simulation de trafic (démonstration)'),
 ('simulation.allowProduction', '0', 'Autorise la simulation en production (garde-fou)'),
 ('simulation.tickSeconds', '60', 'Intervalle entre deux ticks de simulation'),
 ('simulation.validityMinutes', '15', 'Durée de fraîcheur des agrégats simulés'),
 ('simulation.maxSegments', '1200', 'Nombre maximal de segments simulés par tick'),
 ('simulation.confidence', '0.85', 'Confiance affichée pour une donnée simulée'),
 ('simulation.retentionHours', '48', 'Purge des agrégats simulés anciens')
ON CONFLICT (key) DO NOTHING;

INSERT INTO permissions (code, description) VALUES
 ('admin.simulation.read', 'Consulter l''état de la simulation de trafic'),
 ('admin.simulation.write', 'Démarrer, arrêter et réinitialiser la simulation de trafic')
ON CONFLICT (code) DO NOTHING;

INSERT INTO role_permissions (role_id, permission_code)
SELECT r.id, p.code FROM roles r, permissions p
WHERE r.name IN ('SUPER_ADMIN','OPERATEUR') AND p.code LIKE 'admin.simulation.%'
ON CONFLICT DO NOTHING;
