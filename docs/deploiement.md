# Déploiement et mise en pilote — Ambotaka

Ce document liste **ce qui reste à faire hors du code**. Les éléments marqués ⚠ sont des décisions ou vérifications que le code ne peut pas prendre à votre place.

## 0. Changement de marque et identifiants

- L’application Android utilise maintenant `com.ambotaka.app`. Android et Google Play la considèrent comme une application distincte : les installations existantes ne seront pas mises à jour par ce nouvel identifiant. Publiez-la comme une nouvelle application ou décidez explicitement d'une stratégie de migration avant la diffusion.
- La base SQLite locale et les clés de stockage web portent aussi le nouvel identifiant ; l’historique local, le consentement et l’identifiant d’installation antérieurs ne sont pas repris automatiquement.
- Les noms de services Render et de base déclarés dans le Blueprint ont changé. Vérifiez le plan de synchronisation Blueprint avant validation ; sauvegardez et restaurez les données si vous devez les transférer vers la nouvelle base.
- L’API actuellement vérifiée est `https://ambotaka-api.onrender.com/api/v1`. Le Blueprint configure cette URL dans `BACKEND_URL`. Si Render attribue un autre domaine, remplacez-la par l’URL réelle sur le service console et mettez aussi à jour `EXPO_PUBLIC_API_URL` dans les profils EAS.

## 1. TomTom (fournisseur retenu : famille **Orbis**)

- [ ] Créer **deux clés** sur le portail TomTom :
  - **Clé serveur** (secrète) : services *Routing* et *Search* → `MAP_API_KEY` du backend.
  - **Clé carte** (embarquée dans l'app, donc visible) : service *Maps* **uniquement** → `EXPO_PUBLIC_TOMTOM_MAP_KEY`.
- [x] Validation locale effectuée le 2026-12-01 : style Orbis (1 source, 121 couches), 6/6 recherches de lieux, 3 itinéraires sur les 3 trajets de référence, instructions de guidage présentes. Détail : [`docs/lot0-routage.md`](lot0-routage.md).
- [x] ⚠ **Couverture Search/Geocoding de Madagascar** : testée avec succès sur 6 requêtes (Analakely, Ivato, Isotry, Ankorondrano, Ambohimanarina, etc.). La sélection sur la carte reste disponible comme secours.
- [x] ⚠ **Trafic temps réel** : absent à Antananarivo (retard `live` = 0 s, aucun écart avec `historical`). `MAP_TRAFFIC_VALIDATED=false` confirmé ; l'app affiche « durée de référence ». La simulation de démonstration prend le relais, avec provenance explicite.
- [ ] Les points du script sont **approximatifs** : les ajuster s'ils sont rejetés comme « trop éloignés d'une route ».
- [ ] ⚠ **Conditions d'utilisation** : texte d'attribution à afficher (`EXPO_PUBLIC_MAP_ATTRIBUTION`, « © TomTom » par défaut), quotas, coûts, conservation et cache autorisés.
- [ ] Vérifier sur un appareil que les tuiles se chargent (le script indique si l'URL de tuiles contient la clé).

## 2. Backend

### Déployer sur Render sans Docker

Le Blueprint [`render.yaml`](../render.yaml) déclare l'API NestJS et la console Next.js en runtime Node natif, ainsi que Render Key Value (compatible Redis/Valkey). La base PostgreSQL est hébergée sur Supabase et son URL est configurée comme secret Render. Il n'utilise ni le Dockerfile du backend ni `docker-compose.yml`.

1. Créer un projet Supabase dans la région souhaitée. Dans **Database > Extensions**, activer PostGIS et conserver le schéma par défaut `extensions`, comme le recommande [la documentation Supabase](https://supabase.com/docs/guides/database/extensions/postgis). Laisser la base vide : les migrations Render créeront le schéma applicatif et l’import OSM y chargera le réseau. N’utilise pas le mot de passe `service_role` ou une clé API Supabase comme URL SQL.
2. Dans Supabase, récupérer la chaîne PostgreSQL du **Session pooler** (pas le Transaction pooler) et ajouter `sslmode=require` aux paramètres si absent. Le Session pooler est nécessaire aux verrous consultatifs PostgreSQL utilisés par les scripts d’import. Ne partage pas cette URL : elle contient le mot de passe de la base.
3. Dans Render, choisir **New > Blueprint** (pas **New > Web Service**), connecter le dépôt GitHub `YassinLokhat/Ambotaka`, sélectionner la branche `dev` et le Blueprint `/render.yaml` à la racine. Renseigner la chaîne de connexion Supabase comme secret `DATABASE_URL` du service `ambotaka-api`; le Blueprint la déclare `sync: false`. Ne l’ajoute jamais au dépôt ni à une variable cliente.
4. **Avant d’accepter le plan Blueprint**, vérifier toute proposition de suppression de l’ancienne base Render `ambotaka-db`. Le choix actuel est de repartir avec une base Supabase vide et le seul réseau routier ; ne supprime cependant l’ancienne base qu’après avoir vérifié que l’API fonctionne avec Supabase et que les données utiles ne doivent pas être conservées.
5. Le Blueprint choisit les plans `free` pour l'API, la console et Key Value dans la région Singapore. Ils conviennent à un essai, pas à une production durable : les services web s'endorment après inactivité et les données Key Value ne sont pas persistées. Les limites et politiques de conservation de Supabase dépendent du plan choisi.
6. Lors de la première synchronisation, saisir `MAP_API_KEY`, `ADMIN_BOOTSTRAP_USERNAME` et `ADMIN_BOOTSTRAP_PASSWORD` comme secrets/variables privés dans Render. Choisir un identifiant conforme (3–32 caractères : a-z, 0-9, `.`, `_`, `-`) et un mot de passe fort d'au moins 12 caractères. `JWT_SECRET` et `METRICS_TOKEN` sont générés par Render. Ne mets jamais ces valeurs ni la clé TomTom serveur dans GitHub.
7. Le build attendu exécute `npm ci --include=dev && npm run build && npm prune --omit=dev`. Au démarrage, `npm run migrate && npm run start` applique les migrations avant l'API. La première migration crée PostGIS dans `extensions` si l’extension n’est pas déjà activée ; toutes les connexions backend ajoutent ce schéma au `search_path`. Les logs ne doivent pas montrer `load build definition from Dockerfile`. `/api/v1/health` renvoie 200 lorsque PostgreSQL répond et, si `monitor.redisEnabled=1`, lorsque Redis répond aussi. Tant que Redis n'est pas utilisé, `monitor.redisEnabled` reste à 0 et `/health` indique `redis: disabled`.
8. Après les migrations au démarrage, l'API crée automatiquement le compte configuré en `SUPER_ADMIN` uniquement si aucun administrateur n'existe. Se connecter à la console avec ces identifiants, puis retirer `ADMIN_BOOTSTRAP_USERNAME` et `ADMIN_BOOTSTRAP_PASSWORD` de l'environnement Render et redéployer. L'amorçage ne modifie jamais un compte existant ; sans ces variables, la création manuelle reste disponible avec `node backend/scripts/create-admin.js`.
9. Créer un compte `ADMIN` pour l'exploitation quotidienne et réserver `SUPER_ADMIN` à l'audit et à la gestion des rôles. `AUDITEUR` n'est pas créé par défaut : voir [`docs/roles-administration.md`](roles-administration.md).
10. L’API est actuellement accessible à `https://ambotaka-api.onrender.com/api/v1`; le Blueprint configure cette adresse dans `BACKEND_URL` du service `ambotaka-admin-web`. Si le domaine change, mettez à jour `BACKEND_URL` et `EXPO_PUBLIC_API_URL` dans les profils EAS.
**Diagnostic du déploiement précédent :** les premiers logs `load build definition from Dockerfile` et `node:20-alpine` venaient d'un Web Service Docker manuel. Les logs suivants en Node échouaient sur `nest: not found`, car `npm run build` était lancé sans `npm ci --include=dev`. Le `ECONNREFUSED localhost:5432` venait de l'absence de `DATABASE_URL`. En production, Nest et les scripts échouent maintenant avec un message explicite si une variable requise manque, au lieu d'utiliser localhost.

Le mode gratuit est uniquement destiné aux essais : ne stocke pas de données importantes sans sauvegarde. Le backend utilise le runtime Node natif; les fichiers Docker existants peuvent être conservés pour un usage local.

- [ ] Supabase PostgreSQL **avec PostGIS dans `extensions`** ; `npm run migrate` ; Redis (réservé pour BullMQ / limiteurs : voir paramètre `monitor.redisEnabled`).
- [ ] Variables : `DATABASE_URL`, `JWT_SECRET` (≥ 32 caractères : `openssl rand -base64 48`), `METRICS_TOKEN`, `MAP_*`, `CORS_ORIGINS`, `TRUST_PROXY` (nombre de proxys), `NODE_ENV=production`.
- [ ] HTTPS devant l'API (reverse proxy) ; l'API ne parle qu'en HTTP en interne.
- [x] Réseau OSM d'Antananarivo importé et vérifié en local : 67 958 tronçons, 100 % avec vitesse libre. Voir [`docs/lot0-routage.md`](lot0-routage.md).
- [ ] Pour une démonstration en production, synchroniser les autorisations du Blueprint puis démarrer/arrêter le run depuis **Trafic agrégé** dans la console. Ces autorisations ne démarrent pas la simulation. Voir [`docs/simulation-demo.md`](simulation-demo.md).
- [ ] Réseau routier : le fichier `backend/data/antananarivo-roads.geojsonseq.gz` est versionné avec le code. En production, après ouverture du port API, l’import démarre en arrière-plan si aucun tronçon exploitable n’existe. Voir [`docs/lot0-routage.md`](lot0-routage.md).
- [ ] Profils historiques : après quelques jours de trafic **réel**, vérifier que `GET /api/v1/admin/traffic/profiles` expose des profils exploitables (sinon le repli affiche la durée de référence). En démonstration pure, la table reste vide : les agrégats simulés sont exclus. Voir [`docs/profils-historiques.md`](profils-historiques.md).
- [ ] Retours utilisateurs : vérifier la limite `feedback.retentionDays` (365 jours par défaut) et que la purge automatique tourne après quelques jours. Aucun journal technique, GPS ou identifiant d'installation n'est stocké avec le retour ; seules des empreintes de quota sont conservées 2 jours. Voir [`docs/retours-utilisateurs.md`](retours-utilisateurs.md).
- [ ] Créer le premier administrateur avec `ADMIN_BOOTSTRAP_USERNAME` et `ADMIN_BOOTSTRAP_PASSWORD` au démarrage, ou utiliser `node backend/scripts/create-admin.js <identifiant> '<mot de passe ≥ 12 car.>'`.
- [ ] Sauvegardes : planifier `infrastructure/scripts/backup.sh` (cron), **chiffrer et copier hors serveur**, et **tester la restauration** (`restore.sh`) sur une base vide au moins une fois avant le pilote. Aller-retour validé en local (migrations, données et PostGIS restaurés à l'identique).
- [ ] Supervision : protéger `/api/v1/metrics` avec `METRICS_TOKEN` (fourni par Render) et configurer un collecteur Prometheus externe si nécessaire ; aucun service Prometheus/Grafana n'est créé par le Blueprint.

## 3. Console d'administration (`admin-web`) sur Render

Le service `ambotaka-admin-web` est inclus dans le Blueprint [`render.yaml`](../render.yaml) : il utilise `admin-web` comme répertoire racine, Node, `npm ci --include=dev && npm run build` et `npm run start`. Le script de démarrage écoute le port `PORT` fourni par Render.

1. Connectez le dépôt GitHub `YassinLokhat/Ambotaka` dans Render, puis créez ou synchronisez le Blueprint à la racine (`render.yaml`) sur la branche `dev`.
2. Vérifiez le plan de synchronisation avant de l'appliquer si l'API ou la base existent déjà : ne confirmez aucune suppression de service ou de base contenant des données à conserver.
3. Vérifiez que `BACKEND_URL` dans `ambotaka-admin-web` vaut `https://ambotaka-api.onrender.com/api/v1` (ou l’URL réelle attribuée à l’API), puis redéployez la console après toute modification.
4. Attendez la fin des deux déploiements, puis ouvrez l'URL publique Render de `ambotaka-admin-web`. Vérifiez que `/login` s'affiche et que la connexion fonctionne. Si l'API est inaccessible, contrôlez `BACKEND_URL` et les logs des deux services.
5. Un domaine personnalisé peut être associé au service web dans Render. HTTPS est requis en production pour les cookies `Secure`.

`BACKEND_URL` est utilisée uniquement par le serveur Next.js : ne la nommez pas `NEXT_PUBLIC_BACKEND_URL`. Les jetons restent dans les cookies `httpOnly` de la console. Les requêtes vers l'API passent par le relais serveur Next.js, donc aucun réglage CORS du navigateur n'est requis pour ce flux. Avec les plans gratuits, l'API et la console peuvent s'endormir après inactivité ; la première requête peut être lente.

La simulation est autorisée par `SIMULATION_ENABLED=true` et `SIMULATION_ALLOW_PRODUCTION=true` dans le service API (définis par le Blueprint). Ces variables autorisent la fonctionnalité mais ne démarrent aucun run : un administrateur disposant de `admin.simulation.write` doit démarrer ou arrêter le scénario depuis **Trafic agrégé** dans la console. Quand un run est actif, ses segments frais sont aussi publiés sur la carte de l’application web publique et peuvent contribuer aux estimations d’itinéraires. La carte et les recommandations les identifient comme simulés ; ce ne sont pas des mesures réelles. Ne pas activer ces variables si la simulation ne doit pas être disponible en production.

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
| ⚠ Conservation des retours utilisateurs | 365 j (paramètre `feedback.retentionDays`) | Validation produit / juridique |
| ⚠ Texte de politique de confidentialité et de consentement | version `2026-11-v1`, texte court dans l'app | Rédaction et validation |
| ⚠ Seuils métier (rayon d'incident, confiance, gain minimal, pénalités d'incident, contributeurs minimum) | valeurs de départ arbitraires | Calibrage pendant le pilote |
| ⚠ Authentification des conducteurs | aucun compte (identifiant d'installation) | Garder ou non pour la V1 |
| ⚠ Version Android minimale | non définie | Après essais sur appareils |

## 6. Ce qui n'a PAS été fait / vérifié

- Aucun essai sur téléphone ou émulateur (build natif, GPS arrière-plan, notifications, rendu de la carte).
- TomTom a été appelé réellement le 2026-12-01 (style, recherche, 3 itinéraires, guidage, comparaison live/historique). Voir [`docs/lot0-routage.md`](lot0-routage.md).
- Simulation de trafic testée localement (démarrage, tick, arrêt, priorité des mesures réelles, reprise après redémarrage) ; pas encore exécutée sur Render ni sur un appareil Android.
- Pas de test de charge, pas d'audit de sécurité externe, pas de test d'intrusion.
- Le Blueprint Render déploie l'API et la console depuis `dev` ; l'application Android n'est pas incluse dans ce déploiement.
- Les alertes techniques sont visibles dans la console uniquement (pas de courriel/SMS).
- Pas de suivi GPS garanti en arrière-plan (limites Android) ; navigation hors ligne non disponible (cartes hors ligne non validées).
