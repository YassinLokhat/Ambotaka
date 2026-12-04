-- RM-09 / décision D3 : les signalements n'influencent pas directement le calcul des itinéraires
-- dans le MVP. Le paramètre existe pour la suite, mais l'administration refuse de l'activer.
INSERT INTO system_parameters (key, value, description) VALUES
 ('reco.incidentsEnabled', '0', 'RM-09 : autoriser les signalements dans le calcul des itinéraires (0 = non dans le MVP)')
ON CONFLICT (key) DO NOTHING;
