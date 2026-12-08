# Simulation de trafic — démonstration Antananarivo

## 1. Statut et principe

TomTom ne fournit pas de trafic temps réel exploitable à Antananarivo (voir
[`lot0-routage.md`](lot0-routage.md)). La décision D4 consiste à produire une **simulation réaliste**
dans la même table que les agrégats réels, mais avec une provenance explicite :

- `traffic_statistics.simulated = true` ;
- `traffic_statistics.source = 'SIMULATED'` ;
- `traffic_statistics.simulation_run_id` vers un run de `simulation_runs` ;
- `sample_count = 0` et `contributor_count = 0` : aucun conducteur réel n’est compté.

La simulation est **désactivée par défaut**. Elle ne remplace jamais la collecte réelle et ne doit
jamais être présentée comme une mesure terrain. Quand un run est actif, ses tronçons sont visibles
sur la carte publique et peuvent alimenter l'estimation des itinéraires ; ils sont identifiés comme
simulés, tracés en pointillés et présentés comme des données de démonstration.

## 2. Modèle de trafic

Le modèle est déterministe : à graine, segment, sens et instant donnés, la vitesse est toujours la
même. Il combine :

1. **Courbe horaire locale** (UTC+3, sans heure d’été) : nuit fluide, pointe du matin vers 7 h 30,
   plateau de journée, pointe du soir vers 18 h. Les vitesses descendent jusqu’à environ 36 % de la
   vitesse libre sur les axes principaux.
2. **Points de congestion** : Analakely, Isotry, Ankorondrano, 67 Ha, Andravoahangy, Mahamasina,
   Ankadifotsy, Ambohimanarina, Analamahitsy, route d’Ivato, Andoharanofotsy, Ambohipo. Leur influence
   est gaussienne et se cumule sans dépasser 60 %.
3. **Asymétrie domicile-travail** : le matin, les axes qui vont vers le centre sont plus chargés ;
   le soir, les axes de sortie le sont.
4. **Bruit lisse** : variation par segment et par sens, interpolée sur des fenêtres de 5 minutes pour
   éviter les sauts visuels entre deux ticks.
5. **Week-end** : samedi et dimanche sont plus fluides ; le vendredi soir est légèrement plus chargé.

Les incidents n’entrent pas dans le calcul (décision D3). La classification `FLUIDE` / `RALENTI` /
`CONGESTIONNE` réutilise les seuils métier existants (`traffic.fluidRatio`, `traffic.slowRatio`).
Le calcul des recommandations applique la même règle : `reco.incidentsEnabled` vaut 0 et
l’administration refuse toute activation (422 `MVP_INCIDENTS_DISABLED`), conformément à RM-09.

### Scénarios

| Scénario | Effet |
|---|---|
| `REALISTE` | Suit l’heure locale réelle. Scénario par défaut. |
| `FLUIDE` | Circulation presque libre, utile pour tester l’absence de recommandation. |
| `DENSE` | Congestion renforcée, utile pour les captures de démonstration. |
| `HEURE_POINTE` | Fige la courbe à 18 h, quel que soit l’instant réel. |

## 3. Données et garanties de provenance

Migration : `backend/migrations/007_simulation.sql`.

- `simulation_runs` conserve le scénario, la graine, la configuration, le statut, les horodatages et
  le nombre d’agrégats écrits.
- Un seul run est actif à la fois. Un nouveau démarrage arrête et purge le précédent.
- L’agrégation réelle garde la priorité : son upsert remet `simulated=false` et
  `source='CROWDSOURCED_GPS'` ; l’upsert simulé ne met à jour que les lignes
  `simulated=true` de la même fenêtre.
- L’API `GET /traffic` expose `dataMode` (`REEL`, `SIMULE`, `MIXTE`, `AUCUNE`) et le drapeau
  `simulated` par segment, y compris en production. Elle préfère une ligne réelle à une ligne
  simulée de même segment et sens.
- L’application web publique affiche les tronçons simulés en pointillés et l'indique dans le
  compteur et la légende (« simulation, pas une mesure réelle »). Si mesures et simulation sont
  présentes, le compteur distingue les deux types de tronçons.
- L’application mobile trace aussi les tronçons simulés en pointillés et indique « Trafic simulé
  pour la démonstration · aucune mesure réelle dans cette zone » (ou « Trafic mixte » avec le
  décompte), avec un avertissement sur la carte de recommandation.
- Les recommandations qui utilisent la simulation affichent « Ralentissements simulés pour la
  démonstration », renvoient `trafficDataMode='SIMULE'` et conservent `simulated=true` dans les
  raisons.
- L’arrêt ou la réinitialisation supprime les agrégats simulés : aucune donnée de démonstration ne
  reste affichée après l’arrêt.
- La supervision technique (`MonitoringService`) et le résumé d’administration calculent les
  indicateurs réels avec `simulated=false`. Les tronçons simulés sont présentés séparément.

### 3.1 Preuve de bascule vers une mesure réelle (test local)

Le 2026-12-01, sur la base PostGIS locale :

1. Trois installations de test ont donné leur consentement statistique.
2. Elles ont envoyé 6 observations à 12 km/h sur un tronçon déjà simulé (2 observations chacune).
3. L’agrégation périodique a publié, dans la même fenêtre de 5 minutes, une ligne
   `simulated=false`, `source='CROWDSOURCED_GPS'`, `sample_count=6`, `contributor_count=3`,
   classée `RALENTI`.
4. `GET /traffic` a répondu `dataMode='MIXTE'` et renvoyé la ligne réelle pour ce tronçon,
   jamais la ligne simulée.
5. Un tick de simulation déclenché ensuite n’a pas écrasé la mesure réelle : le tick n’a mis à jour
   que les lignes `simulated=true`.
6. Les agrégats simulés sont restés à `sample_count=0` et `contributor_count=0`.

Les installations et observations de ce test ont ensuite été supprimées de la base locale : la
démonstration ne contient que des données simulées, et la preuve ci-dessus sert de référence.

## 4. API d’administration

Permissions : `admin.simulation.read` et `admin.simulation.write` (accordées à `SUPER_ADMIN`,
`ADMIN` et `OPERATEUR` par les migrations 007 et 008).

| Méthode | Chemin | Rôle |
|---|---|---|
| `GET` | `/api/v1/admin/simulation` | État, run courant, volumes réel/simulé, paramètres. |
| `POST` | `/api/v1/admin/simulation/start` | Démarre un run (scénario, graine, tick, segments, validité). |
| `POST` | `/api/v1/admin/simulation/stop` | Arrête le run et purge les agrégats simulés. |
| `POST` | `/api/v1/admin/simulation/reset` | Arrête et supprime tous les agrégats simulés. |
| `POST` | `/api/v1/admin/simulation/tick` | Force un tick immédiat. |

Exemple de démarrage :

    POST /api/v1/admin/simulation/start
    Authorization: Bearer <jeton admin>
    Content-Type: application/json

    {"scenario":"HEURE_POINTE","seed":424242,"maxSegments":1200,"tickSeconds":60}

## 5. Activation

Lancer ou arrêter un run se fait depuis la page **Trafic agrégé** de la console, avec la
permission `admin.simulation.write`. L’administrateur choisit le scénario puis démarre la
simulation ; l’arrêt demande confirmation et purge les agrégats simulés du run.

Les variables `SIMULATION_ENABLED=true` et `SIMULATION_ALLOW_PRODUCTION=true` autorisent la
fonctionnalité sur le service API en production. Elles ne démarrent pas de run. Le Blueprint les
configure pour Render ; si l’autorisation n’est pas présente, le bouton de démarrage reste désactivé.
Les anciens paramètres `simulation.enabled` et `simulation.allowProduction` ne pilotent plus le
run et sont masqués dans la configuration générale.

Paramètres disponibles :

| Paramètre | Défaut | Rôle |
|---|---:|---|
| `simulation.tickSeconds` | 60 | Intervalle entre deux ticks. |
| `simulation.validityMinutes` | 15 | Fraîcheur des agrégats simulés. |
| `simulation.maxSegments` | 1200 | Tronçons simulés par tick (stratifiés par classe). |
| `simulation.confidence` | 0,85 | Confiance affichée, explicitement simulée. |
| `simulation.retentionHours` | 48 | Purge des agrégats simulés anciens. |

Le run reprend automatiquement après un redémarrage de l’API si la simulation est toujours autorisée.
Sinon, il est marqué `INTERROMPU` au démarrage.

## 6. Limites connues

- Une seule instance d’API doit faire tourner la simulation ; le modèle n’utilise pas de verrou
  distribué.
- La sélection des tronçons est faite au démarrage du run : un import OSM ou un changement de
  `maxSegments` nécessite un nouveau démarrage.
- Les points de congestion sont fixes et approximatifs. Ils ne constituent pas une prévision.
- Le modèle ne simule pas d’incidents, de travaux ni de fermetures (D3).
- Les agrégats simulés ne doivent pas servir à calibrer les seuils métier sans le dire explicitement.
- Les profils historiques (Lot 2b) excluent les agrégats simulés : en démonstration pure, aucun profil n’est
  construit et le repli affiche la durée de référence.

## 7. Passage aux données réelles

1. `POST /api/v1/admin/simulation/stop` (purge les agrégats simulés).
2. Retirer les variables `SIMULATION_ENABLED` et `SIMULATION_ALLOW_PRODUCTION` du déploiement si la simulation ne doit plus être disponible.
3. Les observations GPS réelles alimentent `gps_observations` puis `AggregationService` écrit dans
   `traffic_statistics` avec `simulated=false` et `source='CROWDSOURCED_GPS'`.
4. L’API et l’application n’ont pas besoin d’être modifiées : `dataMode` passera à `REEL` dès que
   des agrégats réels frais existent.
