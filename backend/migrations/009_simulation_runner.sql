ALTER TABLE simulation_runs
  ADD COLUMN last_error text;

INSERT INTO system_parameters (key, value, description)
VALUES ('simulation.routePreviewEnabled', '1', 'Active l''aperçu de trafic simulé, clairement étiqueté, sur les itinéraires proposés')
ON CONFLICT (key) DO NOTHING;

WITH active_runs AS (
  SELECT id, row_number() OVER (ORDER BY started_at DESC, id) AS position
  FROM simulation_runs
  WHERE status='RUNNING'
)
UPDATE simulation_runs r
SET status='INTERROMPU',
    stopped_at=COALESCE(r.stopped_at, now()),
    last_error='Simulation interrompue lors de la mise à niveau'
FROM active_runs a
WHERE r.id=a.id AND a.position > 1;

CREATE UNIQUE INDEX simulation_one_running_run
  ON simulation_runs (status)
  WHERE status='RUNNING';
