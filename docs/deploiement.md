# Déploiement et mise en pilote — RoadPulse

Ce document liste **ce qui reste à faire hors du code**. Les éléments marqués ⚠ sont des décisions ou vérifications que le code ne peut pas prendre à votre place.

## 1. TomTom (fournisseur retenu : famille **Orbis**)

- [ ] Créer **deux clés** sur le portail TomTom :
  - **Clé serveur** (secrète) : services *Routing* et *Search* → `MAP_API_KEY` du backend.
  - **Clé carte** (embarquée dans l'app, donc visible) : service *Maps* **uniquement** → `EXPO_PUBLIC_TOMTOM_MAP_KEY`.
- [ ] Lancer `MAP_API_KEY=… node backend/scripts/tomtom-check.js` : il teste le style de carte, la recherche (Madagascar), 3 itinéraires, le guidage et l'écart trafic « live » / « historique ».
- [ ] ⚠ **Couverture Search/Geocoding de Madagascar** : non confirmée par les pages TomTom que j'ai consultées. Si la recherche ne renvoie rien, la sélection de destination par recherche est inutilisable : prévoir la sélection sur la carte (déjà disponible) ou un autre fournisseur de géocodage.
- [ ] ⚠ **Trafic temps réel** : TomTom ne l'indique pas pour Madagascar. Garder `MAP_TRAFFIC_VALIDATED=false` tant que le script et un test terrain ne montrent pas le contraire (l'app affiche alors « durée de référence »).
- [ ] Les points du script sont **approximatifs** : les ajuster s'ils sont rejetés comme « trop éloignés d'une route ».
- [ ] ⚠ **Conditions d'utilisation** : texte d'attribution à afficher (`EXPO_PUBLIC_MAP_ATTRIBUTION`, « © TomTom » par défaut), quotas, coûts, conservation et cache autorisés.
- [ ] Vérifier sur un appareil que les tuiles se chargent (le script indique si l'URL de tuiles contient la clé).

## 2. Backend

### Déployer sur Render sans Docker

Le Blueprint [`render.yaml`](../render.yaml) déclare l'API NestJS et la console Next.js en runtime Node natif, Render Postgres et Render Key Value (compatible Redis/Valkey). Il n'utilise ni le Dockerfile du backend ni `docker-compose.yml`.

1. Dans Render, choisir **New > Blueprint** (pas **New > Web Service**), connecter le dépôt GitHub `YassinLokhat/Ambotaka`, sélectionner la branche `prototype` et le Blueprint `/render.yaml` à la racine pour tester cette configuration. Le Blueprint pointe aussi les services API et console sur `prototype`; la branche `dev` n'est pas modifiée.
2. Si un service `roadpulse-api` a déjà été créé manuellement (Docker ou Node), ne crée pas un second service sans vérifier le plan de synchronisation Blueprint. Il doit utiliser le runtime Node et raccorder `roadpulse-db` et `roadpulse-redis`. Arrête-toi si Render propose de supprimer une base ou un stockage dont tu veux garder les données. Ne supprime jamais Postgres avant une sauvegarde vérifiée.
3. Le Blueprint choisit les plans `free` pour l'API, la console, Postgres et Key Value dans la région Singapore. Ils conviennent à un essai, pas à une production durable : les services web s'endorment après inactivité, la base expire après 30 jours et les données Key Value ne sont pas persistées.
4. Lors de la première synchronisation, saisir `MAP_API_KEY`, `ADMIN_BOOTSTRAP_USERNAME` et `ADMIN_BOOTSTRAP_PASSWORD` comme secrets/variables privés dans Render. Choisir un identifiant conforme (3–32 caractères : a-z, 0-9, `.`, `_`, `-`) et un mot de passe fort d'au moins 12 caractères. `JWT_SECRET` et `METRICS_TOKEN` sont générés par Render. Ne mets jamais ces valeurs ni la clé TomTom serveur dans GitHub.
5. Le build attendu exécute `npm ci --include=dev && npm run build && npm prune --omit=dev`. Au démarrage, `npm run migrate && npm run import:osm && npm run start` applique les migrations, importe le réseau OSM puis lance l'API. L'import est transactionnel, protégé par un verrou PostgreSQL et enregistré par empreinte; les redémarrages réutilisent le marqueur et ne réimportent pas les voies. Le GeoJSON `backend/antananarivo-roads.geojson` doit être inclus dans la branche déployée. Le premier démarrage peut être plus long et `/api/v1/health` ne répond qu'après l'import. Les logs ne doivent pas montrer `load build definition from Dockerfile`. `/api/v1/health` renvoie 200 uniquement lorsque Postgres **et** Redis répondent. La migration active PostGIS, pris en charge par Render Postgres.
6. Après les migrations au démarrage, l'API crée automatiquement le compte configuré en `SUPER_ADMIN` uniquement si aucun administrateur n'existe. Se connecter à la console avec ces identifiants, puis retirer `ADMIN_BOOTSTRAP_USERNAME` et `ADMIN_BOOTSTRAP_PASSWORD` de l'environnement Render et redéployer. L'amorçage ne modifie jamais un compte existant ; sans ces variables, la création manuelle reste disponible avec `node backend/scripts/create-admin.js`.
7. Utiliser l'URL `https://roadpulse-api.onrender.com/api/v1` comme `EXPO_PUBLIC_API_URL` dans les profils EAS. Le Blueprint configure automatiquement `BACKEND_URL` de la console avec cette même URL.

**Diagnostic du déploiement précédent :** les premiers logs `load build definition from Dockerfile` et `node:20-alpine` venaient d'un Web Service Docker manuel. Les logs suivants en Node échouaient sur `nest: not found`, car `npm run build` était lancé sans `npm ci --include=dev`. Le `ECONNREFUSED localhost:5432` venait de l'absence de `DATABASE_URL`. En production, Nest et les scripts échouent maintenant avec un message explicite si une variable requise manque, au lieu d'utiliser localhost.

Le mode gratuit est uniquement destiné aux essais : ne stocke pas de données importantes dessus et exporte toute donnée à conserver avant l'expiration de Postgres. Le backend utilise le runtime Node natif; les fichiers Docker existants peuvent être conservés pour un usage local.

### Tester la simulation du trafic

1. Connecte-toi à la console avec un compte qui possède `admin.simulation.read` et `admin.simulation.write`.
2. Dans **Configuration**, active `simulation.enabled` (`1`). En production, active également `simulation.allowProduction` (`1`) uniquement pour la durée du test.
3. Ouvre **Simulation du trafic**, choisis un scénario et une graine, puis démarre. Le premier tick écrit immédiatement des statistiques; les suivants suivent `simulation.tickSeconds`.
4. Les scénarios disponibles sont `calme`, `matin`, `soir` et `demo_recommandation`. La graine rend les variations reproductibles pour un même segment et une même fenêtre.
5. Arrête la simulation après le test. L'arrêt supprime les statistiques simulées et ne touche pas aux statistiques issues des observations réelles. Toute la simulation et les modifications de configuration sont consignées dans le journal d'audit.

Les statistiques synthétiques sont marquées `simulated=true` et `source=SIMULATION`; ne les interprète pas comme des données observées sur la route. Le service utilise un verrou PostgreSQL pour empêcher plusieurs instances de lancer des ticks concurrents. Une erreur de tick interrompt l'exécution et apparaît dans l'historique de la console.

Sur l'application mobile, le choix d'une destination calcule aussi un aperçu synthétique pour chaque itinéraire proposé. Les états congestionné, ralenti et fluide sont répartis de façon reproductible le long de l'itinéraire quand au moins trois tronçons OSM correspondent. Les tronçons sont colorés sur la carte; les choix d'itinéraire affichent leur durée ajustée, les états simulés et la couverture OSM. Un avertissement permanent précise que ce trafic est fictif et ne reflète pas les conditions routières réelles. Cet aperçu est calculé à la demande, n'est pas enregistré dans les statistiques réelles et peut être désactivé avec `simulation.routePreviewEnabled=0`. Il ne remplace pas la validation d'une source de trafic en temps réel.

- [ ] PostgreSQL 16 **avec PostGIS** ; `npm run migrate` ; Redis (réservé pour BullMQ / limiteurs : voir paramètre `monitor.redisEnabled`).
- [ ] Variables : `DATABASE_URL`, `JWT_SECRET` (≥ 32 caractères : `openssl rand -base64 48`), `METRICS_TOKEN`, `MAP_*`, `CORS_ORIGINS`, `TRUST_PROXY` (nombre de proxys), `NODE_ENV=production`.
- [ ] HTTPS devant l'API (reverse proxy) ; l'API ne parle qu'en HTTP en interne.
- [ ] Vérifier les logs du premier démarrage : `npm run import:osm` importe le GeoJSON versionné après les migrations. Sans le fichier `backend/antananarivo-roads.geojson` dans la branche déployée, l'API ne démarre pas.
- [ ] Créer le premier administrateur avec `ADMIN_BOOTSTRAP_USERNAME` et `ADMIN_BOOTSTRAP_PASSWORD` au démarrage, ou utiliser `node backend/scripts/create-admin.js <identifiant> '<mot de passe ≥ 12 car.>'`.
- [ ] Sauvegardes : vérifier qu'une copie chiffrée hors Render est créée régulièrement et tester une restauration sur une base vide avant le pilote.
- [ ] Sauvegarde chiffrée hors Render : le script `backend/scripts/backup-to-s3.js` crée un dump PostgreSQL, le vérifie puis l'envoie vers S3/R2/B2 avec AES-256-GCM; il purge les objets de plus de `BACKUP_KEEP_DAYS`. Il peut être lancé avec `npm run backup:s3` depuis un runner disposant de `pg_dump`, d'un accès réseau autorisé à la base et des variables S3. Une planification automatique sans Cron Render payant nécessite un runner externe toujours disponible avec une IP de sortie stable autorisée dans Render. Générer `BACKUP_ENCRYPTION_KEY` avec `openssl rand -base64 32` et en conserver une copie hors Render et hors du bucket. Le rôle d'accès S3 doit être limité au bucket/préfixe choisi et autoriser `PutObject`, `ListBucket` et `DeleteObject`.
- [ ] Pour la sauvegarde manuelle depuis Ubuntu, installer le client PostgreSQL (`sudo apt install postgresql-client`), autoriser temporairement l'IP de sortie dans Render, puis lancer depuis `backend/` `npm run backup:s3`. Définir dans le terminal `DATABASE_URL`, `BACKUP_S3_BUCKET`, `BACKUP_S3_REGION`, `BACKUP_S3_ENDPOINT` (laisser vide pour AWS S3), `BACKUP_S3_ACCESS_KEY_ID`, `BACKUP_S3_SECRET_ACCESS_KEY` et `BACKUP_ENCRYPTION_KEY`. La clé AES est une valeur Base64 de 32 octets; ne pas la perdre : elle est nécessaire pour déchiffrer toutes les archives. Le fichier distant est chiffré et authentifié; le format se termine en `.dump.rpb`.
- [ ] Vérification/restauration : télécharger un objet `.dump.rpb`, le déchiffrer avec `BACKUP_ENCRYPTION_KEY` via `node scripts/decrypt-backup.js archive.dump.rpb archive.dump`, puis vérifier `pg_restore --list archive.dump`. Pour une restauration, utiliser une base cible vide et `pg_restore --no-owner --no-acl --exit-on-error --dbname="$TARGET_DATABASE_URL" archive.dump`; ne pas ajouter `--clean` à une base contenant des données.
- [ ] Supervision : protéger `/api/v1/metrics` avec `METRICS_TOKEN` (fourni par Render) et configurer un collecteur Prometheus externe si nécessaire ; aucun service Prometheus/Grafana n'est créé par le Blueprint.

## 3. Console d'administration (`admin-web`) sur Render

Le service `roadpulse-admin-web` est inclus dans le Blueprint [`render.yaml`](../render.yaml) : il utilise `admin-web` comme répertoire racine, Node, `npm ci --include=dev && npm run build` et `npm run start`. Le script de démarrage écoute le port `PORT` fourni par Render.

1. Connectez le dépôt GitHub `YassinLokhat/Ambotaka` dans Render, puis créez ou synchronisez le Blueprint à la racine (`render.yaml`) sur la branche `prototype` pour le test.
2. Vérifiez le plan de synchronisation avant de l'appliquer si l'API ou la base existent déjà : ne confirmez aucune suppression de service ou de base contenant des données à conserver.
3. Après la création du service `roadpulse-api`, vérifiez que `BACKEND_URL` dans `roadpulse-admin-web` est `https://roadpulse-api.onrender.com/api/v1`. Si Render attribue un autre domaine à l'API, mettez à jour cette variable avec son URL HTTPS publique, terminée par `/api/v1`, puis redéployez la console.
4. Attendez la fin des deux déploiements, puis ouvrez l'URL publique Render de `roadpulse-admin-web`. Vérifiez que `/login` s'affiche et que la connexion fonctionne. Si l'API est inaccessible, contrôlez `BACKEND_URL` et les logs des deux services.
5. Un domaine personnalisé peut être associé au service web dans Render. HTTPS est requis en production pour les cookies `Secure`.

`BACKEND_URL` est utilisée uniquement par le serveur Next.js : ne la nommez pas `NEXT_PUBLIC_BACKEND_URL`. Les jetons restent dans les cookies `httpOnly` de la console. Les requêtes vers l'API passent par le relais serveur Next.js, donc aucun réglage CORS du navigateur n'est requis pour ce flux. Avec les plans gratuits, l'API et la console peuvent s'endormir après inactivité ; la première requête peut être lente.

- [ ] `BACKEND_URL` vers l'API ; la servir en **HTTPS** (cookies `Secure` en production) ; la restreindre par réseau/VPN si possible.
- [ ] Changer tout mot de passe d'amorçage ; créer des comptes nominatifs ; limiter `SUPER_ADMIN`.

## 4. Application Android (EAS Build)

- [ ] `eas.json` : profils `development`, `preview` (APK interne), `production` (AAB). Le trafic HTTP en clair n'est autorisé **que hors production** (`app.config.js`).
- [ ] Renseigner `EXPO_PUBLIC_API_URL` (**https**) et `EXPO_PUBLIC_TOMTOM_MAP_KEY` pour chaque profil (variables EAS ou `env` du profil).
- [ ] Premier `eas build --profile development --platform android` puis tests sur **appareils réels** (GPS arrière-plan, notifications, MapLibre).
- [ ] Google Play : fiche, politique de confidentialité publique, déclaration de collecte de la localisation.

## 5. Décisions à prendre (je ne peux pas les trancher)

| Sujet | Valeur actuelle | Décision attendue |
|---|---|---|
| ⚠ Conservation des observations brutes | 24 h (paramètre `traffic.rawRetentionHours`) | Avis juridique / produit |
| ⚠ Conservation des agrégats, journaux techniques, audit, métriques | 30 j / non purgés / non purgé / 14 j | Durées par catégorie |
| ⚠ Texte de politique de confidentialité et de consentement | version `2026-11-v1`, texte court dans l'app | Rédaction et validation |
| ⚠ Seuils métier (rayon d'incident, confiance, gain minimal, pénalités d'incident, contributeurs minimum) | valeurs de départ arbitraires | Calibrage pendant le pilote |
| ⚠ Authentification des conducteurs | aucun compte (identifiant d'installation) | Garder ou non pour la V1 |
| ⚠ Version Android minimale | non définie | Après essais sur appareils |

## 6. Ce qui n'a PAS été fait / vérifié

- Aucun essai sur téléphone ou émulateur (build natif, GPS arrière-plan, notifications, rendu de la carte).
- Aucun appel réel à TomTom (formats lus dans la documentation, testés avec des réponses simulées) : le script ci-dessus est fait pour combler ce manque.
- Pas de test de charge, pas d'audit de sécurité externe, pas de test d'intrusion.
- Le Blueprint Render déploie l'API et la console depuis `dev` ; l'application Android n'est pas incluse dans ce déploiement.
- Les alertes techniques sont visibles dans la console uniquement (pas de courriel/SMS).
- Pas de suivi GPS garanti en arrière-plan (limites Android) ; navigation hors ligne non disponible (cartes hors ligne non validées).
