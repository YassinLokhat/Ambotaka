# Lot 0 - Validation routage

Date : 2026-12-01

## Résultat

**Décision : GO provisoire TomTom.**

TomTom est conservé comme fournisseur routage et cartographie pour la démo. Le trafic
temps réel n'est pas validé : `MAP_TRAFFIC_VALIDATED=false` reste la valeur retenue.

## Vérifications

| Critère | Résultat |
|---|---|
| Recherche de lieux | 6 requêtes sur 6 avec au moins un résultat |
| Itinéraires | 3 trajets testés, 3 alternatives reçues sur chaque trajet |
| Guidage | Instructions présentes sur tous les itinéraires |
| Alignement OSM à 12 m | 100 % pour les 9 itinéraires |
| Alignement OSM à 20 m | 100 % pour les 9 itinéraires |
| Vitesses libres | 99,3 % des voies carrossables importées dans l'extrait |
| Live / historique | Aucun écart observé sur les 3 trajets |

## Données utilisées

- Extrait Geofabrik : `madagascar-261130.osm.pbf`
- Voies exportées dans `backend/antananarivo-roads.geojson`
- Tracés TomTom exportés dans `backend/lot0-tomtom-routes.geojson`

## Commandes

```bash
MAP_API_KEY=<clé Routing/Search> node backend/scripts/tomtom-check.js
.venv/bin/python backend/scripts/extract-antananarivo-roads.py \
  madagascar-261130.osm.pbf backend/antananarivo-roads.geojson
node backend/scripts/lot0-alignment.js \
  backend/antananarivo-roads.geojson backend/lot0-tomtom-routes.geojson
```

## Paramètres retenus

- Provider principal : TomTom
- `MAP_TRAFFIC_VALIDATED=false`
- Export OSM limité aux voies carrossables autour d'Antananarivo
- Basculer vers OSRM uniquement si une validation terrain ultérieure fait échouer
  l'alignement ou si les résultats TomTom ne produisent pas d'alternatives exploitables.
