# Profils historiques de trafic — Lot 2b (RM-25 à RM-31)

## 1. Principe

Un profil historique décrit la durée de parcours **typique** d’un tronçon, dans un sens, pour un
jour de la semaine et une tranche horaire. Il sert de repli lorsque le trafic récent n’est pas
disponible, sans jamais être présenté comme une mesure temps réel.

Règle de provenance, appliquée sans exception : **seuls les agrégats réels** (`traffic_statistics.simulated = false`)
alimentent les profils. La simulation de démonstration (D4) n’écrit jamais dans `historical_profiles`,
même lorsqu’elle alimente `GET /traffic`. En démonstration pure, la table des profils reste donc vide.

Aucune coordonnée GPS, aucun identifiant d’installation ni aucune donnée individuelle n’est stocké :
le profil ne contient qu’un agrégat par tronçon / sens / jour / tranche.

## 2. Découpage temporel (RM-26)

- 7 jours ISO : lundi = 1 … dimanche = 7.
- 12 tranches de 2 heures, en intervalles semi-ouverts `[début, fin[` :

| Tranche | Heures locales | Tranche | Heures locales |
|---|---|---|---|
| T1 | 00:00–02:00 | T7 | 12:00–14:00 |
| T2 | 02:00–04:00 | T8 | 14:00–16:00 |
| T3 | 04:00–06:00 | T9 | 16:00–18:00 |
| T4 | 06:00–08:00 | T10 | 18:00–20:00 |
| T5 | 08:00–10:00 | T11 | 20:00–22:00 |
| T6 | 10:00–12:00 | T12 | 22:00–00:00 |

L’heure locale est calculée avec un décalage UTC fixe (`profiles.utcOffsetMinutes = 180`,
Antananarivo = UTC+3 toute l’année, sans heure d’été). Aucune dépendance à la base de fuseaux
horaires n’est nécessaire.

## 3. Calcul (RM-27 à RM-29)

Migration : `backend/migrations/010_historical_profiles.sql`.

1. Fenêtre glissante de `profiles.windowDays` jours (30 par défaut), fenêtres d’agrégation closes.
2. Pour chaque fenêtre de 5 minutes : durée de parcours = `longueur_m / (vitesse_moyenne / 3,6)`.
   Les fenêtres sans observation réelle ou sans vitesse exploitable sont écartées.
3. Regroupement par `(segment_id, direction, day_of_week, slot)`.
4. **Médiane** des durées (robuste aux valeurs extrêmes), quartiles Q1/Q3 pour la dispersion,
   nombre de fenêtres, nombre d’observations et nombre de jours distincts.
5. Un profil n’est conservé que si le nombre de fenêtres atteint `profiles.minSamples` (10).
6. Écriture par lots (upsert), puis suppression des profils qui ne sont plus alimentés par la
   fenêtre glissante.

La vitesse typique est recalculée à partir de la durée médiane et de la longueur du tronçon. Elle
n’est pas une moyenne des vitesses instantanées.

## 4. Confiance (formule initiale, à calibrer)

```
confiance = stabilité × récurrence × volume
stabilité  = 1 − min(1, (Q3 − Q1) / médiane)
récurrence = min(1, jours_distincts / profiles.fullDays)
volume     = min(1, fenêtres / profiles.minSamples)
```

Un profil n’est **exploitable** que si `sample_count >= profiles.minSamples` **et**
`confidence >= profiles.minConfidence` (0,6 par défaut, RM-25). Un profil présent mais sous le
seuil est conservé pour l’observation, mais n’est jamais utilisé dans une estimation.

## 5. Ordre de repli (RM-24 / RM-30 / RM-31)

Pour chaque tronçon d’un itinéraire, dans cet ordre :

1. **Trafic récent** : agrégat frais, `confidence >= reco.minTrafficConfidence` (0,6 depuis RM-24),
   issu d’une fenêtre de **5 minutes**, au moins 5 observations (la simulation, identifiée par
   `simulated=true`, en est exemptée pour ses compteurs). `traffic.windowMinutes` doit donc rester à 5
   pour que les agrégats alimentent les itinéraires.
2. **Profil historique** : profil du jour et de la tranche courante, exploitable au sens ci-dessus.
3. **Durée de référence** du fournisseur d’itinéraire.

Un tronçon couvert par du trafic récent ne reçoit pas de profil : le récent est prioritaire.
La réponse expose :

- `estimationSource` : `TRAFIC_RECENT`, `PROFIL_HISTORIQUE`, `DUREE_REFERENCE` ou `INDISPONIBLE` ;
- `estimationSources` : toutes les sources utilisées (itinéraire mixte) ;
- `estimatedDurationSeconds`, `estimationConfidence`, `coverage` ;
- `dataInsufficient` : vrai si aucune donnée de trafic exploitable n’a été trouvée ;
- `trafficDataMode` : `REEL`, `SIMULE`, `MIXTE` ou `AUCUNE` ;
- dans les recommandations, `reasons[].kind = 'PROFILE'` avec un libellé explicite
  (« Profil historique du mercredi 18:00–20:00… »).

Le classement des itinéraires (RM-32) utilise la durée estimée, puis la durée fournisseur en cas
d’égalité.

## 6. Recalcul et exploitation

| Méthode | Chemin | Permission |
|---|---|---|
| `GET` | `/api/v1/admin/traffic/profiles` | `admin.traffic.read` |
| `POST` | `/api/v1/admin/traffic/profiles/recompute` | `admin.traffic.write` |

Le recalcul est également planifié chaque jour à `profiles.recomputeHourLocal` (03:00 locale par
défaut). Un verrou consultatif PostgreSQL empêche deux recalculs simultanés ; un run en échec est
consigné dans `profile_recompute_runs` avec son message d’erreur. Chaque recalcul manuel est audité
(`PROFILE_RECOMPUTE`).

Paramètres (`system_parameters`) :

| Paramètre | Défaut | Rôle |
|---|---:|---|
| `profiles.enabled` | 1 | Active le calcul et l’usage des profils. |
| `profiles.windowDays` | 30 | Fenêtre glissante en jours. |
| `profiles.minSamples` | 10 | Fenêtres valides minimum par profil. |
| `profiles.minConfidence` | 0,6 | Confiance minimale d’un profil exploitable. |
| `profiles.fullDays` | 4 | Jours distincts pour une récurrence maximale. |
| `profiles.recomputeHourLocal` | 3 | Heure locale du recalcul quotidien. |
| `profiles.utcOffsetMinutes` | 180 | Décalage UTC fixe (UTC+3). |

## 7. Vérification locale avec des données réelles contrôlées

La démonstration ne contient que de la simulation : les profils doivent rester vides. Pour vérifier
le calcul sans contaminer la démonstration, utiliser une base locale et un jeu réel contrôlé :

1. insérer un tronçon et au moins 10 fenêtres `simulated=false` sur plusieurs jours, à la même
   heure locale ;
2. `POST /api/v1/admin/traffic/profiles/recompute` avec un compte `ADMIN` ou `SUPER_ADMIN` ;
3. vérifier `GET /api/v1/admin/traffic/profiles` : `total`, `usable`, `byDay` ;
4. appeler `POST /api/v1/routes/search` à l’heure correspondante : l’itinéraire doit exposer
   `estimationSource='PROFIL_HISTORIQUE'` lorsque le trafic récent est absent ;
5. supprimer les lignes de test.

Les tests automatisés couvrent ce scénario :
`backend/test/profiles.e2e.spec.ts` (calcul, exclusion des simulés, purge, seuils) et
`backend/test/estimation.e2e.spec.ts` (priorité du récent, repli profil, seuil RM-24, absence de vitesse
libre). Les exécuter sur une base dédiée (`roadpulse_test`) : ils tronquent les tables métier.

## 8. Limites connues

- La formule de confiance est une **initiale non validée** : elle devra être calibrée sur des
  données de terrain.
- Un profil est spécifique au sens de circulation ; un agrégat de sens 0 s’applique aux deux sens.
- Les jours fériés ne sont pas distingués des jours ordinaires.
- Les profils ne constituent ni une prévision, ni une mesure temps réel ; l’interface l’indique
  explicitement.
- En démonstration pure (simulation uniquement), aucun profil n’est disponible : le repli affiche
  la durée de référence et `dataInsufficient=true`.
