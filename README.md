# Ambotaka — Lots 1 à 8 + préparation TomTom / production

Monorepo (spec v1.1). Ce lot fournit : backend NestJS (monolithe modulaire), PostgreSQL + PostGIS, Redis, Docker, CI, format d'erreur homogène, `/api/v1/health`, Swagger, migrations SQL versionnées.

## Démarrage

```bash
cp .env.example .env
docker compose up -d postgres redis
cd backend
npm install
npm run migrate
npm run start:dev
```

- Santé : http://localhost:3000/api/v1/health (`redis: disabled` tant que `monitor.redisEnabled=0`)
- OpenAPI : http://localhost:3000/api/docs
- Tests : `npm test`
- Tout en Docker : `docker compose --profile full up --build`

## Application mobile (Lot 2)

```bash
cd mobile-android
cp .env.example .env      # EXPO_PUBLIC_API_URL = http://10.0.2.2:3000/api/v1 (émulateur)
npm install
npx expo run:android      # development build natif (MapLibre/Location : pas Expo Go)
```

Backend : renseigner `MAP_PROVIDER` (`mapbox` ou `tomtom`) et `MAP_API_KEY` dans `.env`.
Endpoints : `GET /api/v1/places/search?q=…&lat=…&lon=…` et `POST /api/v1/routes/search`.

L’application mobile comprend une carte MapLibre avec trafic et incidents issus du backend,
la recherche de lieux et la comparaison d’itinéraires, le signalement d’incidents, un écran de
navigation, les notifications liées aux incidents, le profil et les réglages. L’historique des
trajets et certaines préférences restent stockés localement sur l’appareil.

### Interfaces mobiles

- Les écrans mobile réutilisent les tokens de `mobile-android/src/core/theme.ts` : palettes
  claire/sombre, espacements, typographies et rayons. Le choix clair/sombre/système est enregistré
  dans les préférences locales, y compris pour la carte.
- Les parcours couvrent l’onboarding et les permissions, la recherche et la comparaison
  d’itinéraires, la navigation, les incidents et leurs filtres, le signalement en plusieurs étapes,
  les notifications, l’historique, le profil invité, l’aide et la confidentialité.
- Le signalement demande catégorie, description facultative et position sur carte avant
  confirmation. Les données API actuelles ne définissent pas de champ de gravité ; l’interface
  n’invente donc pas de niveau qui ne serait pas transmis.
- L’historique ne conserve pas de trace GPS ni de géométrie d’itinéraire. Le détail affiche les
  résumés disponibles et explique cette limite au lieu de présenter une carte fictive.
- Les états de trafic simulé restent distingués des mesures reçues ; les écrans ne présentent pas
  la simulation comme une observation réelle.

## Lot 3 : navigation et restauration

Logique pure et testée dans `mobile-android/src/feature/navigation/session/` (`npm test` dans `mobile-android`) :
règle des 24 h (T0 = première interruption), expiration conservatrice si l'horloge est incohérente, durée effective, résumés sans trace GPS (30 jours), persistance SQLite.
L'état de session fait foi en local ; les endpoints serveur de sessions viendront avec la synchronisation (Lot 7).

## Lot 4 : signalements et incidents

- `POST /api/v1/reports` (en-tête `X-Installation-Id` = UUID aléatoire généré par l'app) : valide, rapproche d'un incident proche du même type (PostGIS, rayon configurable) ou en crée un.
- `GET /api/v1/incidents?lat&lon&radiusMeters` · `GET /api/v1/incidents/:id` · `POST /api/v1/incidents/:id/confirmations` (`CONFIRMATION` | `CONTESTATION`, une réponse par installation).
- Seuils (rayon, durée de vie, confiance, anti-abus) dans la table `system_parameters`, **valeurs initiales à calibrer au pilote**.
- Tests d'intégration PostGIS : `DATABASE_URL=... npm run migrate && npm test` dans `backend` (ignorés sans `DATABASE_URL`). **Utiliser une base dédiée** (par exemple `ambotaka_test`) : les tests tronquent les tables métier et ne doivent jamais viser la base de démonstration.

## Lot 5 : trafic communautaire

- `PUT /api/v1/consents/statistics` · `GET /api/v1/consents` : consentement statistique, distinct de la permission GPS. Le retrait supprime les observations brutes côté serveur (rejouable).
- `POST /api/v1/traffic-observations` : lots de 100 max, refusés (403) sans consentement ; validation, appariement PostGIS au segment le plus proche, déduplication. **Aucune coordonnée brute n'est stockée.**
- `GET /api/v1/traffic?lat&lon` : agrégats frais avec source, fraîcheur et confiance ; `DONNEES_INSUFFISANTES` si rien n'est publiable (jamais « fluide » par défaut).
- Publication d'un tronçon seulement à partir de N contributeurs distincts (paramètre, 3 par défaut).
- **Réseau routier requis** : importer un GeoJSON OSM d'Antananarivo avec
  `node backend/scripts/import-segments.js roads.geojson 150` (tronçons découpés à ~150 m ; vitesses de référence estimées par classe de route).
  Sans segments, aucune observation n'est appariée.

## Lot 6 : recommandations d'itinéraires

- `POST /api/v1/recommendations/evaluate` : l'appli envoie la partie restante de l'itinéraire ; le serveur calcule les alternatives, retrouve l'itinéraire courant parmi les candidats, estime les retards à partir du trafic communautaire frais **avec la même méthode pour tous** et ne répond que si le gain, la confiance et les données le justifient.
- `PATCH /api/v1/recommendations/:id/decision` (`ACCEPTEE` | `IGNOREE`) : une recommandation expirée (120 s par défaut) ne peut plus être acceptée. `GET /api/v1/recommendations?sessionId=` pour l'historique.
- Aucune géométrie d'itinéraire n'est conservée côté serveur. Conformément à RM-09 (décision D3), les signalements et incidents ne modifient pas le calcul dans le MVP : `reco.incidentsEnabled` reste à 0 et l'administration refuse de l'activer.

## Lot 2b : profils historiques de trafic

- Recalcul quotidien (03:00 locale) de profils par tronçon, sens, jour de semaine et tranche de 2 h, à partir d'une fenêtre glissante de 30 jours.
- **Seuls les agrégats réels** (`simulated=false`) alimentent les profils : la simulation de démonstration n'est jamais utilisée pour les construire.
- Médiane des durées observées, quartiles, nombre de jours distincts et confiance (stabilité × récurrence × volume). Un profil n'est utilisé que si `sample_count >= 10` et `confidence >= 0,6`.
- Ordre de repli : trafic récent fiable (confiance ≥ 0,6 et ≥ 5 observations) → profil historique → durée de référence. La réponse expose `estimationSource`, `estimationSources`, `coverage` et `dataInsufficient`.
- Administration : `GET /api/v1/admin/traffic/profiles` et `POST /api/v1/admin/traffic/profiles/recompute` (audité).
- Détails, formule de confiance et vérification locale : [`docs/profils-historiques.md`](docs/profils-historiques.md).

## Retours utilisateurs (RM-65 à RM-67)

- Écran Android `/feedback` : description libre et catégorie facultative, envoi volontaire uniquement. **Aucun journal technique, aucune position GPS et aucune donnée personnelle ne sont joints.**
- `POST /api/v1/feedback` (en-tête `X-Installation-Id`, sans compte) : validation stricte, description bornée, quota par installation et par IP (identifiants hachés, non associés au retour), message clair sans réseau.
- Retours stockés dans PostgreSQL, distincts des incidents routiers : ils ne modifient jamais les itinéraires, les observations GPS ou les statistiques de trafic. Purge automatique selon `feedback.retentionDays` (365 jours par défaut).
- Console : écran **Retours utilisateurs** avec filtres catégorie/statut, détail et changement de statut (`NOUVEAU`, `EN_COURS`, `RESOLU`, `REJETE`). Permissions `admin.feedback.read` / `admin.feedback.write` pour `SUPER_ADMIN` et `ADMIN` ; chaque changement est audité.
- Détails : [`docs/retours-utilisateurs.md`](docs/retours-utilisateurs.md).

## Lot 7 : confidentialité et synchronisation robuste

- `POST /api/v1/deletion-requests` (`idempotencyKey` + `types` : `GPS_OBSERVATIONS`, `INCIDENT_CONTRIBUTIONS`, `RECOMMENDATIONS` ou `ALL`) : idempotente, limitée à l'installation, « CONFIRMEE » seulement après exécution complète. `GET /deletion-requests[/:id]` pour le suivi.
- Registre d'effacement : chaque domaine déclare comment effacer ses données (pas de dépendance croisée).
- `POST /reports` accepte `clientReportId` : rejeu sans doublon (file hors ligne).
- Mobile : file persistante (SQLite) de suppressions et de signalements, backoff exponentiel avec gigue, suppressions prioritaires, aucune retransmission de données dont la suppression est en attente, notifications locales sans coordonnées (suppression confirmée / bloquée), tâche d'arrière-plan + reprise à l'ouverture, au retour au premier plan et toutes les 30 s.
- SDK 52 : `expo-background-fetch` ; à migrer vers `expo-background-task` en passant au SDK 53+.

## Lot 8 : console d'administration et supervision

**Premier administrateur** (automatique au démarrage de l'API après les migrations) : définir `ADMIN_BOOTSTRAP_USERNAME` (3–32 caractères : a-z, 0-9, `.`, `_`, `-`) et `ADMIN_BOOTSTRAP_PASSWORD` (12 caractères minimum) dans l'environnement du backend. Le compte reçoit le rôle `SUPER_ADMIN` uniquement si la base ne contient encore aucun administrateur ; les comptes existants et leurs mots de passe ne sont jamais modifiés. Retirer ces variables après la création initiale. Aucun identifiant ni mot de passe par défaut n'est codé dans l'application.

Création manuelle alternative (après `npm run migrate`) :
```bash
cd backend && node scripts/create-admin.js mon.admin 'un-mot-de-passe-de-12-caracteres-min'
```
**Console web** (`admin-web`, Next.js) :
```bash
cd admin-web && cp .env.example .env.local && npm install && npm run dev   # http://localhost:3001
```
- **Authentification** : mots de passe Argon2id, JWT d'accès 15 min, jeton de rafraîchissement **rotatif** (rejouer un ancien jeton révoque la session), verrouillage après 5 échecs / 15 min (aussi pour les comptes inexistants), sessions révoquées côté serveur à la déconnexion, au changement de mot de passe et à la désactivation.
- **Console = BFF** : les jetons restent dans des cookies `httpOnly` + `SameSite=Strict` ; le JavaScript de la page ne les voit jamais. En-tête anti-CSRF exigé sur toute écriture ; relais limité à `/admin/*`.
- **RBAC** : permissions relues en base à chaque requête (un changement de rôle s'applique au jeton déjà émis). Rôles initiaux : `SUPER_ADMIN` (protégé, seul à lire l'audit et à modifier les rôles/permissions), `ADMIN` (administration quotidienne : comptes, configuration, modération, supervision, simulation) et `OPERATEUR` (exploitation). `AUDITEUR` n'est plus créé par défaut : c'est un rôle opt-in à créer explicitement si un besoin de lecture seule hors audit apparaît. Impossible de supprimer le dernier super administrateur actif.
- **Rôles opt-in** : `AUDITEUR` n'est pas créé par défaut. Un `SUPER_ADMIN` peut le créer via `POST /api/v1/admin/roles` (sans `admin.audit.read`, réservé) puis l'assigner. Un `ADMIN` ne peut ni créer, ni modifier, ni promouvoir un compte `SUPER_ADMIN`.
- **Audit** : connexions, refus, gestion des comptes/rôles, changements de configuration (ancienne et nouvelle valeur), modération, traitement des incidents. Table **append-only** (triggers SQL interdisant UPDATE/DELETE/TRUNCATE).
- **Supervision** : métriques toutes les 60 s, règles d'anomalie (erreurs 5xx, latence p95, agrégation en retard, suppressions bloquées, Redis si activé, panne de base consignée au rétablissement), incidents techniques + alertes (acquittement), export Prometheus `GET /api/v1/metrics` (`docker compose --profile monitoring up`).
- **Production** : `JWT_SECRET` (≥ 32 car.) et `METRICS_TOKEN` obligatoires ; servir la console en HTTPS (cookies `Secure`).

## TomTom et mise en production

- Fournisseur par défaut : **TomTom Orbis** (Routing v3 + Search v1). Deux clés distinctes : serveur (secrète) et carte (embarquée, Maps seul).
- Vérification réelle à Antananarivo : `MAP_API_KEY=… node backend/scripts/tomtom-check.js`.
- Sauvegarde / restauration : `infrastructure/scripts/backup.sh` et `restore.sh`.
- Check-list complète, décisions à prendre et limites : **`docs/deploiement.md`**.

## Suite

Le socle des lots 1 à 8 est en place. Deux validations récentes conditionnent la démonstration :

- **Validation routage (Lot 0)** : TomTom Orbis et le réseau OpenStreetMap sont validés à Antananarivo ; le trafic temps réel n'y est pas disponible. Voir [`docs/lot0-routage.md`](docs/lot0-routage.md).
- **Simulation de trafic** : modèle déterministe, provenance explicite (`simulated=true`, `dataMode`), remplaçable par des mesures réelles sans changer l'API. Voir [`docs/simulation-demo.md`](docs/simulation-demo.md).

Prochaines étapes : test terrain Android/Render, calibration des seuils (dont la confiance des profils) sur des données réelles, puis revue de conformité du socle d'administration (RM-68→75). Les retours utilisateurs (RM-65→67) sont livrés dans ce lot.
