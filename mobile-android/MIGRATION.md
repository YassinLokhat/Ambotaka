# Migration de la maquette web vers React Native

## État de ce document

Cet inventaire précède toute conversion de l'interface. Les sources de
`Ambotaka-maquette-web/` n'ont pas été modifiées. Les configurations et
ressources déjà présentes dans `mobile-android/` sont conservées en l'état.

La maquette est une application web Vite, React 19 et Tailwind 4, et non du
React Native. Son lanceur sélectionne trois parcours par `#hash`. L'interface
est répartie entre un parcours onboarding/carte, un formulaire de signalement
et un parcours historique/incidents.

## Inventaire demandé : fichiers et responsabilités

| Fichier source | Écrans et états observés | Composants réutilisables et données | Transitions principales |
|---|---|---|---|
| `Ambotaka-maquette-web/src/screens/onboarding/OnboardingApp.tsx` | Splash temporaire ; trois pages de découverte ; autorisations ; autorisation refusée ; entrée vers la carte. La localisation est demandée au premier plan par l'API web. | `PhoneFrame`, barre d'état et de gestes simulées, logo, illustrations de carte SVG (`RoadMap`), boutons principaux/secondaires, étapes onboarding. Contenu statique des trois étapes ; état local du consentement statistique facultatif et de la localisation. | Splash → découverte 1/3 → découverte 2/3 → découverte 3/3 → autorisations → carte ; possibilité de passer, revenir, autoriser ou continuer sans localisation ; refus → réglages ou carte. |
| `Ambotaka-maquette-web/src/screens/onboarding/main-app.tsx` | Carte, fiche de segment de trafic (réduite/intermédiaire/développée), bannières carte hors connexion/position indisponible/trafic indisponible ; destination (récents, suggestions, chargement, aucun résultat, indisponibilité, hors connexion) ; itinéraires (3 choix, aucun disponible, erreur de calcul) ; Trajets ; navigation active, alerte trafic, GPS imprécis, reprise possible/impossible, alternative expirée ; alternative de recalcul ; résumés complet/terminé avant l'arrivée/partiel ; écran « Bientôt disponible ». Le type `View` déclare également `interrupted`, sans branche de rendu correspondante. | `Frame`, `Header`, `MapView`, `TabBar`, `Sheet`, `Notice`, `StateScreen`, `Stat`, `Btn`, `PlaceRow`, `MapButton`, `ManeuverBanner`, clavier AZERTY dessiné. Mock de 5 lieux, 3 itinéraires, durées/distances, statut de trafic, segments, étapes de navigation et résumés. Onze références de cartes Builder.io. | Carte → recherche destination → sélection d'un lieu → comparaison d'itinéraires → navigation → options/recalcul ou fin → résumé → historique/carte. L'onglet Trajets ouvre le planning ; historique/incidents/profil renvoient à un écran générique « Bientôt disponible » dans ce fichier. |
| `Ambotaka-maquette-web/src/screens/onboarding/history.tsx` | Historique : liste, détail, vide, aucun résultat, chargement, erreur, trajet introuvable ; trajet expiré ; échec de carte du détail ; recherche, filtre de période, confirmation de suppression ; thème clair/sombre. Les états initiaux sont passés par `HistInit` (notamment `screen`, `dark`, `confirmDelete`, `tripId`, `mapFail`, `search`, `settle`). | `History`, `DetailHeader`, `Badge`, panneau d'état, `TabBar` du fichier `main-app.tsx`. Mock de quatre trajets, statut Terminé/Annulé/Expiré, dates, durées et distances. | Liste → détail → retour/suppression confirmée ; recherche → résultats/aucun résultat ; réessayer → chargement puis liste ; action « Voir la carte » → onglet Carte. |
| `Ambotaka-maquette-web/src/screens/signalement/SignalementApp.tsx` | Formulaire initial et erreurs de catégorie/localisation ; position sélectionnée ; carte normale, autorisation GPS refusée, position approximative, carte indisponible ; récapitulatif ; envoi en cours, envoi non confirmé, envoi confirmé ; confirmation d'abandon. | `Header`, `Step`, `Pill`, `SectionTitle`, `Footer`, `Banner`, `MapView`. Mock de six catégories, trois gravités et une position « Tunnel d’Ambanidia » ; description facultative limitée à 300 caractères ; six images de carte temporaires. | Formulaire → choix de position / localisation courante → formulaire → vérification → envoi → confirmation. Retour de carte/vérification ; changement de valeurs depuis le récapitulatif ; abandon avec dialogue si le formulaire est modifié. |
| `Ambotaka-maquette-web/src/screens/historique/HistoriqueApp.tsx` | Historique : liste, recherche, filtres Tous/7 jours/30 jours, aucun trajet/en aucun résultat, détail, trajet expiré, confirmation et suppression ; bascule clair/sombre. La liste est également remplacée par Incidents lorsque l'onglet correspondant est sélectionné. | `TripRow`, `AppIcon`, `StatusPill`, cartes de trajet, carte/statistiques de détail et dialogue de suppression ; importe `BottomNav` et `IncidentsScreen`. Mock de quatre trajets. | Historique → recherche/filtre → détail → suppression ou retour ; onglet Incidents → liste/incidents ; barre d'onglets. |
| `Ambotaka-maquette-web/src/screens/historique/IncidentsScreen.tsx` | Liste normale, chargement, hors connexion, erreur, aucun résultat ; détail normal/hors connexion/expiré ; filtres par catégorie, gravité, période et zone ; confirmation/contestation d'incident. Le mode de démonstration expose normal, loading, offline, error et expired. | `IncidentCard`, `Chip`, `ZoneSelect`, `Skeleton`, bandeaux, carte de filtres et détails. Mock de quatre incidents (accident, travaux, danger, embouteillage), niveaux de gravité, dates, distances, descriptions et réponses locales ; une référence de carte temporaire. | Liste → filtres/zone → résultats ; incident → détail → confirmer/contester ou retour ; bouton « Signaler un incident » présent, mais sans gestionnaire de navigation dans la source. |
| `Ambotaka-maquette-web/src/screens/historique/BottomNav.tsx` | Barre à cinq entrées : Carte, Trajets, Incidents, Historique, Profil. Seuls Incidents et Historique sont reliés à `onNavigate` ; Carte, Trajets et Profil sont visuellement présents mais inactifs dans cette version. | `BottomNav`, icônes Tabler. Aucun mock métier. | Incidents ↔ Historique ; les autres entrées n'ont pas de transition implémentée. |
| `Ambotaka-maquette-web/src/styles/index.css` | Styles globaux web : Tailwind, polices, couleur CSS du texte atténué, imports des deux feuilles spécifiques. | Inter Variable, Poppins 600 ; importe `rp-tokens.css` et `historique.css`. | Sans transition applicative. À remplacer par les thèmes et styles natifs partagés. |
| `Ambotaka-maquette-web/src/styles/rp-tokens.css` | Jetons clair/sombre du signalement, thème sombre piloté par `prefers-color-scheme`. | Couleurs de fond/surface/texte, bleu, succès, avertissement, erreur, fond cartographique et Poppins. | Pas de logique ; à fusionner avec les autres palettes. |
| `Ambotaka-maquette-web/src/styles/historique.css` | Styles historiques, navigation basse, incidents, filtres, skeleton, dialogues, thème sombre. | Variables d'application, rayons, typographies, composants carte/badge/bouton, règles responsives et réduction d'animation. | Pas de logique ; à convertir en `StyleSheet` avec le thème partagé. |
| `Ambotaka-maquette-web/README.md` | Documente les trois maquettes, le lanceur web, le faux cadre de téléphone et les limites connues. | Structure des sources et liste déclarée de 15 images Builder.io temporaires. | Référence de migration ; le nombre constaté par recherche dans les sources est de 20 références d'images. |

## Inventaire des écrans et de leurs états

### Onboarding

1. **Splash** — logo Ambotaka, sous-titre « Votre copilote à Antananarivo »,
   indicateur « Chargement… » ; temporisation de 1,8 s vers la découverte.
2. **Découverte 1/3** — « Visualisez le trafic en temps réel » ; illustration
   de trafic.
3. **Découverte 2/3** — « Choisissez le trajet qui vous convient » ; options
   de parcours.
4. **Découverte 3/3** — « Améliorez l’info trafic en signalant un incident » ;
   signalement et contribution statistique facultative.
5. **Autorisations** — demande de localisation en avant-plan, choix distinct
   « Contribuer aux statistiques », continuer sans localisation.
6. **Autorisation refusée** — explication que la carte reste consultable sans
   position en direct, action « Ouvrir les réglages Android » et accès à la
   carte.

Les contenus écrits des trois étapes sont dans `STEPS` de
`OnboardingApp.tsx` et doivent être repris sans reformulation.

### Carte, recherche, trajets et navigation

| Écran | Variantes à rendre accessibles | Données et issues vers |
|---|---|---|
| Carte | Normal ; trafic hors connexion (données en cache) ; position indisponible ; trafic indisponible ; fiche de segment min/intermédiaire/développée. La légende inclut Fluide, Ralenti, Dense et Inconnu. | Segment « Av. de l’Indépendance », 18 km/h, 36 observations et incident « Accident » ; recherche de destination ; onglets. |
| Destination | Destinations récentes ; suggestions ; recherche en cours ; aucun résultat ; recherche indisponible ; hors connexion avec destinations récentes. | Analakely, Ivandry, Lac Anosy, Quartier d’Anosy, Jardin d’Anosy ; sélection vers itinéraires. |
| Itinéraires | Trois options sélectionnables ; aucun itinéraire disponible ; calcul impossible. | Depuis Gare de Soarano ; itinéraires de 24/29/32 min et 8,2/6,9/9,1 km ; démarrer la navigation. |
| Trajets | Écran de préparation, recherche de parcours, destinations récentes et accès à l'historique. | Lac Anosy, Analakely ; lien visuel vers historique. |
| Navigation active | Instruction de manœuvre ; alerte trafic ; GPS imprécis ; reprise possible ; reprise impossible après 24 h ; recommandation alternative expirée ; dialogue de fin. | Indications/durées mockées ; options vers recalcul ; Terminer vers résumé anticipé ; « Quitter » vers carte. |
| Recalcul d'itinéraire | Alternative disponible, ignorer ou accepter. | 12 min, 6,1 km, gain estimé 6 min ; accepter revient à la navigation et marque l'itinéraire recalculé. |
| Résumé | Trajet terminé ; terminé avant arrivée ; résumé partiel sans carte ni distance. | Départ Gare de Soarano, destination choisie, date et durées/distances mockées ; accès historique ou carte. |
| Incidents / Profil dans `main-app.tsx` | Seulement écran générique « Bientôt disponible ». | Aucun contenu fonctionnel supplémentaire dans ce fichier ; les incidents sont détaillés dans `IncidentsScreen.tsx`. |

Le sélecteur caché sur les grands écrans de `main-app.tsx` rend accessibles 26
états de démonstration (carte, fiches, recherche, itinéraires, navigation et
résumés). Il sera remplacé par une route de développement Expo Router,
disponible uniquement avec `__DEV__`.

### Signalement

- **Formulaire** : catégories Danger sur la route, Accident, Route bloquée,
  Nid-de-poule, Inondation, Feu de signalisation en panne ; gravité facultative
  Faible/Modérée/Élevée ; description facultative (300 caractères) ;
  localisation obligatoire.
- **Localisation** : position à confirmer ; accès à la position courante ;
  carte de choix ; GPS refusé ; position approximative ; carte indisponible.
- **Validation** : erreurs visibles si catégorie ou position manquante ;
  récapitulatif avec actions de modification.
- **Envoi** : attente, erreur « Envoi non confirmé » avec données conservées,
  puis confirmation avec rappel que le signalement reste à vérifier.
- **Sortie** : dialogue « Abandonner le signalement ? » si des valeurs sont
  saisies.

La maquette utilise `navigator.geolocation` et `navigator.onLine`. À convertir
en `expo-location` pour permission au premier plan et `@react-native-community/netinfo`.
Aucun suivi en arrière-plan n'est prévu.

### Historique et incidents

| Fonction | États, filtres et données |
|---|---|
| Historique unifié | Liste, recherche, aucun trajet, aucun résultat, chargement, erreur/réessai, trajet introuvable, détail, carte de détail indisponible, trajet expiré, dialogue de suppression, filtre Tous/7 jours/30 jours, clair/sombre. Données communes : Gare de Soarano → Lac Anosy (24 min, 8,2 km), Analakely → Ankorondrano (31 min, 6,4 km), Isoraka → Ambohijatovo (11 min, 2,1 km), et trajet expiré sans destination conservée. |
| Incidents | Liste normale/chargement/hors connexion/erreur/expiré ; liste vide après filtres ; détail disponible/hors connexion/expiré ; réponse confirmée ou contestée ; filtres catégorie, gravité, période et zone. Données : accident, travaux, danger sur la route et embouteillage. |

## Décisions de migration imposées

1. **Historique unique (`history`)** — `HistoriqueApp.tsx` sert de base pour
   l'expérience de liste/détail, recherche, suppression et thème, et les états
   explicitement gérés par `onboarding/history.tsx` sont ajoutés : chargement,
   erreur, vide, aucun résultat, introuvable et carte indisponible. Les données
   de trajet restent des mocks typés et sont centralisées.
2. **Une barre d'onglets** — une seule mise en œuvre Expo Router à cinq onglets :
   Carte, Trajets, Incidents, Historique, Profil. `BottomNav.tsx` n'est pas
   conservée comme deuxième navigation ; ses interactions manquantes sont
   traitées par le layout de routes, pas par des liens muets.
3. **Thème partagé** — les couleurs divergentes de `rp-tokens.css`,
   `historique.css` et `main-app.tsx` sont consolidées sous `src/core/theme` avec
   clair/sombre, couleurs, typographies Inter/Poppins, rayons et espacements.
   Les écrans ne contiendront pas de couleurs littérales.
4. **Carte réelle** — `OpenFreeMapMapProvider` affiche les styles vectoriels
   OpenFreeMap Positron en thème clair et Dark en thème sombre, avec le bundle
   classique MapLibre GL JS 4.7.1 dans une WebView Android accélérée
   matériellement. La carte superpose trafic, incidents, position et
   itinéraires. Le bundle classique prend en charge les WebView sans modules ES
   et les appareils limités à WebGL 1. Un style personnalisé défini par
   `EXPO_PUBLIC_MAP_STYLE_URL` remplace les deux styles. MapLibre et les tuiles
   OpenFreeMap sont chargés en ligne.
5. **Routes natives** — les faux changements d'écran via `useState` sont
   remplacés par Expo Router ; l'état local reste réservé aux variantes d'un
   même écran (chargement, erreur, filtres, confirmation).
6. **Outils de démonstration** — états de recherche/navigation/historique/
   incidents testables dans une route dédiée `__DEV__`, jamais exposée en
   production.

## Écarts observés dans les maquettes web

- `main-app.tsx` déclare `View = "interrupted"` et une image `MAPS.interrupted`,
  mais ne rend aucune branche pour cet état et ne fournit aucun texte d'écran.
  La mission demande néanmoins un écran « navigation interrompue » et interdit
  les fausses instructions. Décision validée : ajouter un écran sobre intitulé
  « Navigation interrompue », sans instruction de manœuvre, et indiquer que le
  guidage est indisponible.
- Dans `main-app.tsx`, les onglets Incidents/Historique/Profil renvoient à
  « Bientôt disponible », alors que les maquettes distinctes contiennent les
  écrans incidents et historique. La conversion les raccordera aux vraies
  routes de maquette existantes, sans inventer d'écran métier.
- `BottomNav.tsx` affiche cinq onglets, mais seuls Incidents et Historique
  répondent aux taps. Le layout natif rendra les cinq onglets cohérents.
- L'action « Signaler un incident » de la liste d'incidents n'est pas reliée
  dans la source web. Le formulaire de signalement existe dans une autre
  maquette ; leur raccordement en route native est nécessaire pour atteindre
  l'écran demandé.
- « Ouvrir les réglages Android » du formulaire de signalement n'a pas d'action
  dans la maquette ; l'action équivalente de l'onboarding répète la demande de
  géolocalisation et n'ouvre pas réellement les réglages.
- Le bouton « Voir le signalement » après envoi réinitialise actuellement le
  formulaire ; aucun écran de détail de ce signalement n'est fourni. Le bouton
  de confirmation de localisation est désactivé si la carte est indisponible.
- Les données de trafic disponibles, y compris les agrégats de simulation du
  backend, sont affichées et utilisées pour l'estimation des itinéraires. Les
  interfaces n'exposent pas de libellé de simulation; si aucune donnée n'est
  disponible, elles indiquent « Trafic non disponible » ou « Données
  insuffisantes » et n'inventent pas un état fluide.
- Les règles vie privée sont cohérentes avec les maquettes consultées :
  consentement statistique facultatif séparé de la localisation ; aucune
  coordonnée GPS affichée ; aucun tracé brut dans le résumé ou dans un trajet
  expiré ; l'envoi d'un signalement n'est pas présenté comme confirmation d'un
  incident.

## Images temporaires

Le README de la maquette indique 15 images, mais 20 références à des URL
`api.builder.io/.../TEMP/...` sont présentes dans les quatre fichiers d'écran.
Les 20 images ont été téléchargées dans `assets/maps/` pour préserver les
références originales. La carte active est fournie par OpenFreeMap ; les
captures Builder.io ne sont pas utilisées comme carte active.

| Source | Clés et identifiants TEMP | Fichiers locaux |
|---|---|
| `onboarding/main-app.tsx` | `main`, `routes`, `nav`, `reroute`, `interrupted`, `seg`, `segMid`, `segFull`, `alert`, `gps`, `summary` (IDs conservés ci-dessus dans l'inventaire source). | `main.png`, `routes.png`, `navigation.png`, `reroute.png`, `interrupted.png`, `segment.png`, `segment-mid.png`, `segment-full.png`, `traffic-alert.png`, `gps.png`, `summary.png`. |
| `signalement/SignalementApp.tsx` | `small`, `filled`, `filledDark`, `pick`, `denied`, `approx` (IDs conservés ci-dessus dans l'inventaire source). | `report-small.png`, `report-filled.png`, `report-filled-dark.png`, `report-pick.png`, `report-denied.png`, `report-approx.png`. |
| `historique/HistoriqueApp.tsx` | Carte claire et carte sombre (IDs conservés ci-dessus dans l'inventaire source). | `history-trip.png`, `history-trip-dark.png`. |
| `historique/IncidentsScreen.tsx` | `MAP_IMAGE` (ID conservé ci-dessus dans l'inventaire source). | `incident.png`. |

## Correspondance réalisée : maquettes et routes natives

| Source maquette | Écrans React Native |
|---|---|
| `onboarding/OnboardingApp.tsx` | `app/(onboarding)/index.tsx`, `discovery/[step].tsx`, `permissions.tsx` → `src/feature/onboarding/screens/`. |
| `onboarding/main-app.tsx` | Onglets `map`, `trips`, `incidents`, `history`, `profile`; routes destination, itinéraires, navigation, interruption, recalcul et résumé → `src/feature/map`, `navigation`, `incidents`, `history` et `profile/screens/`. |
| `onboarding/history.tsx` + `historique/HistoriqueApp.tsx` | Feature fusionnée `history` : `app/(tabs)/history.tsx` et `app/history/[id].tsx` → `src/feature/history/screens/`. |
| `signalement/SignalementApp.tsx` | Formulaire, choix de position, récapitulatif et confirmation → `app/report*.tsx` et `src/feature/incidents/screens/`. |
| `historique/IncidentsScreen.tsx` | Liste et détail → `app/(tabs)/incidents.tsx`, `app/incident/[id].tsx` et `src/feature/incidents/screens/`. |
| `historique/BottomNav.tsx` et `main-app.tsx` | Layout unique à cinq onglets → `app/(tabs)/_layout.tsx`. |
| Notifications décrites dans la spécification UI/UX | `app/notifications.tsx` ; centre local avec état lu/non lu et navigation vers les éléments liés. |
| Feuilles CSS et composants partagés | `src/core/theme/` et `src/core/ui/`. Données statiques sous `src/mocks/` et les mocks de feature. |
| Sélecteur de démonstration | `app/dev-states.tsx` → `src/feature/development/screens/`, limité à `__DEV__`. |

`app/` ne contient que les routes Expo Router, les layouts et des réexports
minces ; les écrans sont rangés par feature. `OpenFreeMapMapProvider` affiche
le même style MapLibre que l'admin-web dans un WebView ; cette carte nécessite
le réseau.

Le fichier source OpenStreetMap `madagascar-261130.osm.pbf` est utilisé côté
backend pour extraire le réseau routier d'Antananarivo vers
`backend/data/antananarivo-roads.geojsonseq.gz`, puis l'importer dans PostGIS
pour le routage. Il n'est pas embarqué dans l'application mobile ni utilisé
comme serveur de tuiles. Le fond cartographique mobile et celui de l'admin-web
proviennent du style distant OpenFreeMap.

## Intégration du logo et des services réels

- Le logo officiel fourni est intégré sous `assets/branding/ambotaka-logo.png`
  et configuré pour le splash ainsi que les icônes Android.
- `OpenFreeMapMapProvider` rend la carte interactive avec MapLibre GL JS dans
  un WebView et le style OpenFreeMap partagé avec l'admin-web. Le fond de carte
  nécessite une connexion internet ; `EXPO_PUBLIC_MAP_STYLE_URL` permet de
  choisir un autre style. Le bundle MapLibre classique est utilisé pour la
  compatibilité des WebView Android ; un indicateur de chargement et un état
  explicite d'indisponibilité sont affichés en cas d'échec. Le PBF sert
  uniquement à l'extraction du réseau routier du backend et n'est pas distribué
  dans l'APK.
- Le client typé centralisé dans `src/core/api/` utilise les routes backend
  sous `/api/v1` et un `X-Installation-Id` UUID persistant. Les recherches de
  lieux et itinéraires, le trafic, les incidents, les signalements, les
  confirmations/contestations, le consentement, les demandes de suppression,
  les retours, les observations et les recommandations sont branchés.
- Les observations GPS ne sont envoyées que pendant l'écran de navigation au
  premier plan et si le serveur confirme un consentement statistique actif.
  Chaque position est éphémère dans l'app ; aucun tracé brut n'est gardé dans
  le résumé. La permission GPS reste distincte du consentement.
- L'historique est propre à l'appareil (résumés uniquement). Le backend actuel
  ne fournit pas d'historique personnel de navigation. La suppression des
  résumés locaux est séparée des demandes de suppression serveur.
- Le DTO backend ne possède pas de champs dédiés pour la sous-catégorie ou la
  gravité des signalements. Le type backend est mappé depuis la catégorie et la
  catégorie/gravité choisie est conservée dans la description transmise ; les
  incidents venant du backend affichent « Gravité non fournie » et ne peuvent
  pas être filtrés par gravité.
- La disponibilité du backend, des services TomTom de géocodage/routage et du
  fond OpenFreeMap doit être surveillée dans l'environnement de déploiement ;
  les contrôles statiques ne les garantissent pas.
- La progression de navigation utilise les étapes renvoyées par le backend.
  Les seuils de proximité GPS du client (35 m à l'arrivée, 45 m à une étape)
  restent à calibrer sur le terrain ; Expo n'active aucun suivi en arrière-plan.

## Vérification de conformité UI/UX

Comparaison effectuée avec `ambotaka-ui-ux-description.md` le 21 décembre 2026.

- Les couleurs d'action et de trafic clair/sombre suivent les valeurs de la
  proposition visuelle. Le sélecteur de détails de circulation expose les
  niveaux réduit, intermédiaire et développé.
- L'onboarding n'est présenté qu'au premier démarrage après enregistrement
  local de la configuration ; le splash redirige ensuite vers la carte.
- Les destinations recherchées sont mémorisées localement (cinq entrées).
  L'écran d'itinéraires indique explicitement l'indisponibilité du réseau.
- La navigation active affiche l'heure d'arrivée estimée et une commande de
  recentrage. Les recommandations périmées ne sont pas acceptables et leur
  expiration est présentée. Une reprise de trajet interrompu est limitée à
  24 heures ; seuls les résumés marqués « Expiré » sont purgés après 30 jours.
- Le centre de notifications conserve sur l'appareil les événements issus des
  actions réellement effectuées (signalements/réponses, recommandations,
  trajets et confidentialité), permet de les marquer comme lus et ouvre l'écran
  associé. Le backend ne fournit pas de fil de notifications ni de notifications
  push : les événements ne sont donc pas synchronisés entre appareils.
- La recherche offre le choix d'un point sur la carte. Le point peut recevoir
  un nom facultatif et est conservé dans les destinations récentes.
- L'application est utilisée sans compte conducteur. Les paramètres du
  terminal et les notifications locales sont liés à l'installation; aucune
  synchronisation de compte entre appareils n'est proposée.

## Vérification courante

- `npm run typecheck` et `npm run lint` passent depuis `mobile-android` après
  les corrections de conformité.
- `npm run build` passe depuis `backend`.
- L'utilisateur a confirmé que l'application fonctionne sur son appareil.
- La disponibilité des API, le rendu des tuiles, les permissions système et
  les interactions de carte restent dépendants d'un essai sur appareil et de
  la configuration de déploiement. Aucun nouvel export Android n'a été exécuté
  pendant cette vérification.
