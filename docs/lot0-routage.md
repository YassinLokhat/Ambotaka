# Lot 0 — Validation du routage TomTom et du réseau OSM à Antananarivo

Date : 2026-12-01  
Décision : **GO** pour TomTom Orbis + réseau OpenStreetMap, avec simulation de trafic explicitement marquée.

## 1. Objectif

La décision D5 imposait de valider la géométrie du fournisseur de routage et la qualité du réseau
routier local avant de développer la simulation et les recommandations. Ce lot vérifie :

1. que TomTom couvre Antananarivo (recherche, itinéraires, guidage) ;
2. que les tracés TomTom s’alignent sur le réseau OpenStreetMap (OSM) importable ;
3. que le trafic TomTom temps réel est réellement disponible, ou qu’il faut le simuler.

## 2. Sources

- **Routage** : TomTom Orbis Routing API v3, mode voiture, trafic historique, jusqu’à 2 alternatives.
- **Réseau** : extrait OSM `madagascar-261130.osm.pbf` (392 572 260 octets), filtré sur la bbox
  `lat -19,10…-18,60` / `lon 47,30…47,80`.
- **Outils** : `osm-pbf-parser@2.3.0`, index spatial en grille, calcul de distance point-segment en Node.
  Aucun PostGIS n’était nécessaire pour l’alignement.

## 3. Méthode d’alignement

1. Extraction des nœuds et des ways `highway` de la bbox.
2. Filtrage des classes routables : `motorway`, `trunk`, `primary`, `secondary`, `tertiary`,
   `unclassified`, `residential`, `living_street`, `service`, `road` et leurs bretelles.
3. Découpage des ways en tronçons d’environ 150 m pour l’alignement, puis indexation en grille de 0,005°.
4. Échantillonnage de chaque tracé TomTom tous les 10 m.
5. Pour chaque point, distance au segment OSM le plus proche et comparaison du cap.
6. Seuils de décision : **GO** si au moins 80 % du tracé est à moins de 12 m ; **NO-GO** si moins de
   60 % ; entre les deux, tolérance à 20 m ou bascule vers OSRM.

## 4. Réseau OSM extrait

| Indicateur | Valeur |
|---|---:|
| Nœuds dans la bbox | 3 574 175 |
| Ways lues | 7 481 810 |
| Ways `highway` retenues | 185 130 |
| Tronçons d’alignement (~150 m) | 65 966 |
| Ways complètes importables | 23 037 |

Répartition des tronçons d’alignement : `unclassified` 33 966, `residential` 18 180,
`tertiary` 5 818, `service` 4 762, `secondary` 1 795, `primary` 1 336, `living_street` 37,
bretelles 72.

Les seules classes sans vitesse libre étaient les bretelles (`primary_link`, `secondary_link`,
`tertiary_link`). Le script d’import leur attribue désormais une vitesse de référence cohérente avec
la classe parente, afin qu’aucun tronçon importé ne reste sans `free_flow_kph`.

## 5. Alignement des itinéraires TomTom

Chaque trajet a été demandé avec deux alternatives. Le tableau donne le pourcentage du tracé à moins
de 12 m et à moins de 20 m d’un segment OSM, la distance médiane, le 90ᵉ percentile et le taux de
points dont le cap correspond au sens du segment à 90° près.

| Trajet | Route | Distance | Durée | ≤ 12 m | ≤ 20 m | Médiane | p90 | Sens ≤ 90° |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| Analakely → Aéroport d’Ivato | #0 | 18,5 km | 28 min | 92,8 % | 95,4 % | 1 m | 9 m | 94,9 % |
| Analakely → Aéroport d’Ivato | #1 | 18,9 km | 31 min | 93,1 % | 96,1 % | 1 m | 8 m | 55,5 % |
| Analakely → Aéroport d’Ivato | #2 | 21,3 km | 31 min | 95,2 % | 96,3 % | 1 m | 7 m | 64,0 % |
| Isotry → Ankorondrano | #0 | 5,5 km | 6 min | 99,1 % | 99,8 % | 0 m | 4 m | 95,8 % |
| Isotry → Ankorondrano | #1 | 7,2 km | 8 min | 98,5 % | 100 % | 0 m | 8 m | 93,8 % |
| Isotry → Ankorondrano | #2 | 7,5 km | 8 min | 98,9 % | 100 % | 0 m | 6 m | 88,9 % |
| Analakely → Ambohimanarina | #0 | 6,8 km | 12 min | 96,6 % | 98,7 % | 0 m | 6 m | 91,2 % |
| Analakely → Ambohimanarina | #1 | 6,4 km | 12 min | 97,0 % | 98,6 % | 0 m | 5 m | 88,2 % |
| Analakely → Ambohimanarina | #2 | 8,5 km | 15 min | 97,0 % | 98,7 % | 0 m | 7 m | 95,5 % |

Le taux de « sens inverse » de certaines alternatives (Ivato #1) ne signifie pas que le tracé est faux :
sur une route à double sens, l’orientation du way OSM est arbitraire. L’alignement géométrique reste
excellent. L’appariement des observations GPS utilise le cap du conducteur et le champ `oneway`,
pas l’orientation brute du way.

## 6. Trafic TomTom à Antananarivo

La requête `traffic=live` a été comparée à `traffic=historical` sur les trois trajets :

- retard live : **0 s** ;
- aucun écart de durée ni de géométrie ;
- aucune instruction ou condition de circulation spécifique.

Conclusion : TomTom ne fournit pas de trafic temps réel exploitable à Antananarivo. La variable
`MAP_TRAFFIC_VALIDATED` reste donc à `false` et les durées d’itinéraire sont présentées comme des
**durées de référence**, jamais comme des estimations de trafic récent.

## 7. Import PostGIS local

Le réseau complet a été importé dans une base PostgreSQL 16 + PostGIS 3.5 locale :

| Indicateur | Valeur |
|---|---:|
| Tronçons importés | 66 022 |
| Tronçons avec `free_flow_kph` | 66 022 (100 %) |
| Longueur moyenne | 121,3 m |
| Longueur minimale | 0,9 m |
| Longueur maximale | 154,6 m |

L’import découpe les ways complètes à 150 m, ce qui explique le léger écart avec les 65 966 tronçons
d’alignement (les bretelles et les extrémités de géométrie produisent quelques tronçons plus courts).

## 8. Décision et conditions

**GO** :

- TomTom couvre la recherche, le calcul d’itinéraire et le guidage à Antananarivo.
- 92,8 % à 99,1 % des tracés sont à moins de 12 m du réseau OSM ; toutes les routes dépassent le seuil
  de 80 %.
- Le trafic temps réel n’étant pas disponible, la simulation est justifiée pour la démonstration.

Conditions :

1. `MAP_TRAFFIC_VALIDATED=false` tant qu’aucune mesure terrain ne démontre le contraire.
2. Toute donnée simulée porte `simulated=true`, `source='SIMULATED'` et un `simulation_run_id` ;
   elle n’est jamais présentée comme une mesure réelle.
3. La simulation n’écrit jamais dans `gps_observations` et n’incrémente aucun compteur de contributeurs.
4. Un import OSM plus récent doit être réaligné avant de servir de référence.
5. Les bretelles doivent conserver une vitesse libre par défaut : sans elle, aucun retard ne peut être
   calculé sur ces tronçons.

## 9. Reproduire

Les commandes ci-dessous supposent une clé TomTom dans `TOMTOM_KEY` et l’extrait PBF à la racine du
dépôt. La clé ne doit jamais être écrite dans un fichier suivi par Git.

    # Extraction OSM + alignement TomTom (script de travail Lot 0)
    TOMTOM_KEY=… node lot0.js madagascar-261130.osm.pbf /tmp/opencode/lot0/out

    # Import du réseau complet dans PostGIS
    DATABASE_URL=… node backend/scripts/import-segments.js /tmp/opencode/lot0/out/tana-roads-full.geojson 150

Le détail chiffré est conservé dans `/tmp/opencode/lot0/out/lot0-results.json` lors de l’exécution.

## 10. Préparer et déployer le réseau routier

Le réseau est extrait manuellement du fichier PBF local, puis le GeoJSON séquence
compressé est poussé dans le dépôt avec le code. Le PBF complet ne doit pas être ajouté au dépôt.

Installer PyOsmium dans un environnement virtuel, puis depuis la racine du dépôt exécuter :

    python3 -m venv .venv-osm
    .venv-osm/bin/pip install osmium
    .venv-osm/bin/python backend/scripts/extract-road-network.py madagascar-261130.osm.pbf

Le script sélectionne les voies routables qui traversent la zone Antananarivo et écrit
`backend/data/antananarivo-roads.geojsonseq.gz`. Il conserve les identifiants OSM, le type de route,
le nom et le sens unique. Les vitesses de référence sont ensuite estimées par classe par le script
d’import. Le fichier compressé est versionné avec le code ; le gros PBF reste ignoré par Git.

En production, l’API démarre puis lance l’import en arrière-plan sans attendre, uniquement si aucun
tronçon avec vitesse exploitable n’existe dans la zone. Aucun interrupteur Render n’est requis ;
`ROAD_NETWORK_AUTO_IMPORT=false` peut explicitement le désactiver. Un verrou PostgreSQL évite deux
imports concurrents ; les logs indiquent la progression et le nombre de voies lues et tronçons créés.
Les redémarrages ne remplacent ni ne suppriment le réseau déjà importé. Dans la console
**Trafic agrégé**, vérifier le nombre de tronçons exploitables avant de démarrer la simulation.

Données © OpenStreetMap contributors, disponibles sous licence ODbL. Pour actualiser le réseau,
générer une nouvelle version du fichier, la pousser avec le code et effectuer une migration contrôlée
de la base ; ne pas effacer l’ancien réseau sans sauvegarde vérifiée.
