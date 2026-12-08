INSERT INTO system_parameters (key, value, description) VALUES
 ('reco.weight.time', '0.35', 'Poids du temps de parcours dans le classement multicritère'),
 ('reco.weight.congestion', '0.25', 'Poids de la congestion dans le classement multicritère'),
 ('reco.weight.incidents', '0.20', 'Poids des incidents dans le classement multicritère'),
 ('reco.weight.distance', '0.10', 'Poids de la distance dans le classement multicritère'),
 ('reco.weight.reliability', '0.10', 'Poids de la fiabilité des données'),
 ('reco.hysteresisGainSeconds', '180', 'Gain supplémentaire minimum avant un changement de recommandation'),
 ('reco.hysteresisScoreDifference', '3', 'Écart de score minimal pour changer de recommandation')
ON CONFLICT (key) DO NOTHING;
