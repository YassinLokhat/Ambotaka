ALTER TABLE traffic_statistics
  ADD COLUMN simulated boolean NOT NULL DEFAULT false,
  ADD COLUMN simulation_run_id uuid;

ALTER TABLE traffic_statistics DROP CONSTRAINT stat_unique;
ALTER TABLE traffic_statistics
  ADD CONSTRAINT stat_unique UNIQUE (segment_id, direction, window_start, simulated);

CREATE TABLE simulation_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  scenario text NOT NULL,
  seed integer NOT NULL,
  config jsonb NOT NULL DEFAULT '{}',
  status text NOT NULL CHECK (status IN ('RUNNING','STOPPED','INTERROMPU')),
  started_at timestamptz NOT NULL DEFAULT now(),
  stopped_at timestamptz,
  last_tick_at timestamptz,
  segments_written integer NOT NULL DEFAULT 0,
  created_by text
);

ALTER TABLE traffic_statistics
  ADD CONSTRAINT traffic_statistics_simulation_run_fk
  FOREIGN KEY (simulation_run_id) REFERENCES simulation_runs(id) ON DELETE SET NULL;

CREATE INDEX traffic_stats_simulated_valid ON traffic_statistics (simulated, valid_until);
CREATE INDEX traffic_stats_simulation_run ON traffic_statistics (simulation_run_id);

INSERT INTO permissions (code, description) VALUES
 ('admin.simulation.read', 'Consulter l''etat de la simulation de trafic'),
 ('admin.simulation.write', 'Demarrer ou arrêter la simulation de trafic');

INSERT INTO role_permissions (role_id, permission_code)
SELECT r.id, p.code
FROM roles r
JOIN permissions p ON p.code IN ('admin.simulation.read','admin.simulation.write')
WHERE r.name = 'SUPER_ADMIN';

INSERT INTO system_parameters (key, value, description) VALUES
 ('simulation.enabled', '0', 'Active ou non la simulation serveur'),
 ('simulation.allowProduction', '0', 'Autorise explicitement la simulation en production'),
 ('simulation.tickSeconds', '60', 'Intervalle entre deux écritures simulées'),
 ('simulation.validityMinutes', '15', 'Durée de validité des agrégats simulés'),
 ('simulation.maxSegments', '500', 'Nombre maximal de segments traités par tick'),
 ('simulation.confidence', '0.85', 'Confiance affichée pour les agrégats simulés');
