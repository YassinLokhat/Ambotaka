# Spécification UI/UX de l'application mobile Ambotaka

## 1. Vision générale de l'interface

L'application mobile Ambotaka doit permettre à un conducteur de
comprendre rapidement l'état du trafic, de trouver un itinéraire adapté
et de suivre son déplacement. L'interface doit privilégier la carte et
les informations utiles à la conduite.

### 1.1. Principes de conception

-   **Cartographie prioritaire :** la carte constitue l'élément central
    de l'expérience.
-   **Lisibilité :** les informations importantes doivent être
    compréhensibles en un coup d'œil.
-   **Utilisation à une main :** les principales actions doivent rester
    facilement accessibles.
-   **Progressivité :** afficher d'abord l'essentiel, puis les détails à
    la demande.
-   **Cohérence :** réutiliser les mêmes couleurs, composants et
    comportements dans toute l'application.
-   **Résilience :** prévoir les situations de perte de réseau, de GPS
    imprécis ou de données indisponibles.

### 1.2. Direction visuelle proposée

  -----------------------------------------------------------------------
  Élément                             Proposition
  ----------------------------------- -----------------------------------
  Bleu nuit                           `#142B45`, identité visuelle et
                                      éléments structurants

  Bleu principal                      `#2878F0`, actions principales et
                                      itinéraire sélectionné

  Vert                                `#17A673`, circulation fluide

  Orange                              `#F2A900`, circulation ralentie

  Rouge                               `#E34B4B`, congestion importante ou
                                      incident critique

  Gris                                `#737F8F`, état inconnu ou
                                      information indisponible

  Fond clair                          `#F4F6F9`

  Texte principal                     `#1B2430`

  Police des titres                   Poppins

  Police du contenu                   Inter
  -----------------------------------------------------------------------

Ces couleurs constituent une proposition graphique à valider pendant la
conception visuelle. Prévoir également un thème sombre.

### 1.3. Règles de composants

-   Hauteur indicative des boutons principaux : 48 à 52 px.
-   Cartes avec des coins arrondis d'environ 16 px.
-   Bottom sheets avec des coins supérieurs arrondis d'environ 24 px.
-   Contraste suffisant entre le texte et son arrière-plan.
-   Icônes accompagnées de libellés lorsque leur signification n'est pas
    évidente.
-   États visuels distincts pour les éléments actifs, désactivés,
    chargés et en erreur.

------------------------------------------------------------------------

## 2. Navigation principale

La navigation principale peut être organisée autour de cinq onglets
accessibles depuis le bas de l'écran :

  -----------------------------------------------------------------------
  Onglet                              Rôle
  ----------------------------------- -----------------------------------
  Carte                               Afficher la carte, rechercher une
                                      destination et consulter le trafic

  Trajets                             Accéder aux itinéraires et aux
                                      déplacements enregistrés

  Incidents                           Consulter les incidents signalés et
                                      signaler un nouvel événement

  Historique                          Retrouver les trajets précédents

  Profil                              Gérer les préférences, les
                                      notifications et la confidentialité
  -----------------------------------------------------------------------

Pendant la navigation active, la barre d'onglets peut être masquée ou
adaptée afin de laisser davantage de place à la carte et aux
instructions de conduite.

------------------------------------------------------------------------

## 3. Pages et écrans à créer

### 3.1. Splash Screen

**Objectif :** présenter brièvement l'identité de l'application pendant
son initialisation.

**Contenu :** - Logo Ambotaka. - Nom de l'application. - Indicateur de
chargement discret.

**Comportement :** - Vérifier l'état de l'application et les éventuelles
données locales nécessaires. - Rediriger vers l'onboarding lors du
premier lancement. - Rediriger vers la carte lors des lancements
suivants, si la configuration initiale est terminée.

### 3.2. Onboarding

**Objectif :** expliquer rapidement la valeur de l'application avant son
utilisation.

Prévoir trois diapositives :

1.  **Visualiser le trafic :** découvrir l'état de la circulation sur la
    carte.
2.  **Choisir un meilleur itinéraire :** comparer plusieurs itinéraires
    selon plusieurs critères.
3.  **Contribuer aux informations routières :** comprendre comment les
    signalements et les observations peuvent améliorer les informations
    disponibles.

**Composants :** - Illustration ou visuel principal. - Titre et
description courte. - Indicateur de progression. - Boutons « Suivant »,
« Précédent » et « Commencer ». - Action « Passer » si elle est
autorisée par le parcours retenu.

### 3.3. Autorisations et consentements initiaux

**Objectif :** expliquer les autorisations nécessaires et distinguer les
usages des données de localisation.

L'interface doit séparer clairement :

-   **Localisation pour la navigation :** nécessaire pour afficher la
    position du conducteur et suivre un trajet.
-   **Contribution facultative aux statistiques de trafic :**
    consentement distinct permettant, si l'utilisateur l'accepte, de
    contribuer aux données utilisées pour estimer les conditions de
    circulation.

**Comportement :** - Expliquer pourquoi chaque autorisation est
demandée. - Déclencher la demande d'autorisation Android au moment
approprié. - Permettre de continuer lorsque le refus d'une autorisation
n'empêche pas l'accès aux fonctions restantes. - Expliquer les
conséquences d'un refus sans présenter la contribution statistique comme
obligatoire.

### 3.4. Accueil : carte principale

**Objectif :** offrir une vue immédiate de la situation routière et
servir de point d'entrée aux fonctionnalités principales.

**Éléments d'interface :** - En-tête avec logo ou nom de l'application,
accès au profil et notifications. - Barre de recherche de destination. -
Carte interactive occupant la majeure partie de l'écran. - Position
actuelle du conducteur, lorsque disponible. - Segments routiers colorés
selon l'état du trafic. - Marqueurs d'incidents. - Contrôles de
recentrage et de zoom. - Légende du trafic, accessible sans masquer la
carte. - Barre de navigation inférieure.

**Comportements :** - Appuyer sur un segment ouvre sa fiche détaillée. -
Appuyer sur un incident ouvre sa fiche. - Appuyer sur la recherche ouvre
l'écran de recherche. - Recentrer la carte sur la position actuelle. -
Afficher un état explicite lorsque les données de trafic sont
indisponibles.

**Hero principal :** la carte elle-même. Il est préférable de ne pas
ajouter une grande bannière marketing qui réduirait inutilement l'espace
cartographique.

### 3.5. Recherche de destination

**Objectif :** permettre à l'utilisateur de trouver un lieu de départ ou
d'arrivée.

**Contenu :** - Champ de recherche. - Bouton d'effacement. - Suggestions
et résultats de recherche. - Destinations récentes. - Possibilité de
sélectionner un point sur la carte, si cette interaction est retenue.

**États à prévoir :** - Recherche en cours. - Résultats disponibles. -
Aucun résultat. - Erreur de recherche. - Connexion indisponible.

### 3.6. Résultats et comparaison des itinéraires

**Objectif :** présenter les itinéraires disponibles et aider
l'utilisateur à choisir.

Chaque carte d'itinéraire peut afficher :

-   Durée estimée.
-   Distance.
-   Niveau de trafic.
-   Nombre d'incidents connus sur le parcours, si disponible.
-   Niveau de confiance ou fraîcheur des informations, si disponible.
-   Éventuelle distinction entre itinéraire recommandé et itinéraires
    alternatifs.

**Exemple de contenu fictif pour une maquette :**

  Itinéraire        Durée   Distance Indication
  -------------- -------- ---------- ------------------------
  Itinéraire A     24 min     8,2 km Recommandé
  Itinéraire B     29 min     6,9 km Plus court en distance
  Itinéraire C     32 min     9,1 km Alternative

Ces valeurs sont uniquement des données de démonstration et ne
représentent pas des estimations réelles.

**Comportements :** - Sélectionner un itinéraire pour le visualiser sur
la carte. - Comparer les critères disponibles. - Lancer la navigation
sur l'itinéraire choisi. - Recalculer les résultats si les données
deviennent obsolètes.

### 3.7. Fiche de segment routier : Bottom Sheet

**Objectif :** afficher les informations détaillées d'un segment sans
quitter la carte.

Le Bottom Sheet doit comporter trois positions, conformément à la
décision de conception retenue :

1.  **Position réduite :** résumé du segment et état du trafic.
2.  **Position intermédiaire :** informations essentielles, vitesse
    moyenne si disponible, observations et dernière mise à jour.
3.  **Position développée :** ensemble des informations disponibles,
    incidents associés et actions proposées.

**Informations possibles :** - Nom ou identification du segment. - État
du trafic. - Vitesse moyenne estimée, si disponible. - Nombre
d'observations prises en compte. - Niveau de confiance de
l'estimation. - Date ou heure de dernière mise à jour. - Incidents
associés.

**Actions possibles :** - Consulter un incident associé. - Signaler un
problème sur le segment, si cette action est prévue. - Fermer la fiche.

### 3.8. Navigation active

**Objectif :** guider le conducteur pendant son déplacement.

**Éléments principaux :** - Carte avec itinéraire sélectionné. -
Instruction de prochaine manœuvre, affichée dans un bandeau supérieur. -
Distance avant la prochaine manœuvre. - Temps restant estimé. - Heure
d'arrivée estimée. - Contrôle permettant de recentrer la carte. - Action
pour terminer la navigation.

**Hero principal :** l'instruction de navigation, accompagnée de la
carte.

L'interface doit limiter les informations secondaires pendant la
conduite et éviter les interactions complexes.

### 3.9. Recommandation d'un itinéraire alternatif

**Objectif :** informer le conducteur lorsqu'un autre itinéraire devient
préférable selon les critères disponibles.

**Contenu de la carte de recommandation :** - Message indiquant qu'un
itinéraire alternatif est proposé. - Durée estimée du nouvel
itinéraire. - Gain ou perte de temps estimé, si calculable. -
Distance. - Principaux éléments ayant motivé la recommandation. -
Indication de fraîcheur des données, si disponible.

**Actions :** - « Accepter » pour adopter le nouvel itinéraire. - «
Ignorer » pour conserver l'itinéraire actuel.

La recommandation doit s'appuyer sur l'approche multicritère retenue
pour le moteur de recommandation. L'interface doit rendre les raisons de
la proposition compréhensibles, sans exposer de détails techniques
inutiles.

Une recommandation devenue obsolète doit être signalée comme telle et ne
doit pas être présentée comme encore valable.

### 3.10. Navigation interrompue et reprise

**Objectif :** gérer les interruptions liées au GPS, au réseau ou à la
disponibilité des données.

**Contenu :** - Message expliquant la nature de l'interruption. -
Dernière position fiable connue, si disponible. - État de la connexion
et du GPS. - Actions « Réessayer », « Reprendre » ou « Quitter », selon
la situation.

**Comportements :** - Ne pas afficher une position incertaine comme si
elle était exacte. - Préserver les informations nécessaires à une
éventuelle reprise. - Respecter la fenêtre de restauration de 24 heures
définie dans la conception du projet. - Informer clairement
l'utilisateur lorsque la reprise n'est plus possible.

### 3.11. Résumé d'un trajet terminé

**Objectif :** présenter un récapitulatif après la fin d'un déplacement.

**Informations possibles :** - Date et heure. - Durée. - Distance. -
Carte miniature du trajet, si les données nécessaires sont
disponibles. - État final du trajet.

**Actions :** - Retourner à la carte. - Consulter le trajet dans
l'historique.

### 3.12. Liste des incidents

**Objectif :** consulter les incidents routiers connus.

**Catégories possibles :** - Accident. - Embouteillage. - Route
bloquée. - Travaux. - Danger sur la route. - Autre.

**Éléments d'interface :** - Liste ou carte des incidents. - Filtres par
catégorie et, si pertinent, par proximité. - Indication de date ou de
fraîcheur. - État de vérification lorsqu'il est disponible.

**États à prévoir :** - Aucun incident. - Chargement. - Erreur de
récupération. - Données indisponibles hors connexion.

### 3.13. Détail d'un incident

**Objectif :** présenter les informations disponibles sur un incident et
permettre à l'utilisateur de réagir.

**Contenu :** - Catégorie. - Position ou segment concerné. - Description
éventuelle. - Date ou heure du signalement. - État de vérification. -
Informations complémentaires disponibles.

**Actions :** - Confirmer l'incident. - Contester l'information.

Un conducteur ne doit pouvoir enregistrer qu'une seule réponse par
incident, conformément à la règle métier retenue. Après sa réponse, les
actions correspondantes doivent être désactivées ou remplacées par
l'état de sa réponse.

### 3.14. Formulaire de signalement

**Objectif :** permettre à l'utilisateur de signaler un événement
routier.

**Champs et contrôles :** - Sélection de la catégorie. - Position GPS ou
choix d'un emplacement sur la carte. - Description facultative. - Bouton
d'envoi.

**Comportements :** - Vérifier les informations obligatoires. - Afficher
clairement la position associée au signalement. - Indiquer que l'envoi a
réussi ou échoué. - Distinguer un signalement soumis d'un incident
confirmé.

### 3.15. Historique des trajets

**Objectif :** retrouver les déplacements précédents.

**Contenu :** - Liste chronologique. - Date. - Durée et distance
lorsqu'elles sont disponibles. - Statut du trajet : terminé, annulé ou
expiré.

**Comportements :** - Ouvrir le détail d'un trajet. - Afficher un état
vide lorsque l'historique ne contient aucun trajet.

### 3.16. Détail d'un trajet historique

**Objectif :** consulter le résumé d'un déplacement passé.

**Informations possibles :** - Date. - Durée. - Distance. - Statut. -
Miniature cartographique, si elle est disponible et autorisée.

La conception prévoit une conservation locale de 30 jours pour le résumé
des trajets expirés. Les traces GPS brutes ou le parcours détaillé ne
doivent pas être conservés si les règles de conception les excluent.

### 3.17. Confirmation de suppression d'un trajet

**Objectif :** éviter une suppression accidentelle.

**Contenu :** - Message indiquant précisément le trajet concerné. -
Bouton « Annuler ». - Bouton « Supprimer ».

La suppression doit être explicite et ne doit pas être déclenchée par
une simple ouverture ou fermeture de l'écran.

### 3.18. Centre de notifications

**Objectif :** regrouper les événements importants de l'application.

**Catégories possibles :** - Navigation. - Trafic. - Recommandation
d'itinéraire. - Incident. - Confidentialité. - Synchronisation.

**Fonctionnalités :** - Liste chronologique. - Différenciation visuelle
entre notifications lues et non lues. - Marquer une notification comme
lue. - Marquer toutes les notifications comme lues. - Ouvrir l'écran
correspondant à une notification.

### 3.19. Profil

**Objectif :** centraliser les informations et les réglages de
l'utilisateur.

**Contenu possible :** - Avatar ou initiales. - Nom ou identifiant
affiché. - Informations de compte, si un compte est utilisé. - Accès aux
paramètres. - Accès à la confidentialité. - À propos de l'application. -
Version installée.

Le parcours d'authentification n'étant pas figé dans cette proposition,
l'écran doit rester adaptable à une utilisation avec ou sans compte.

### 3.20. Paramètres

**Objectif :** permettre la personnalisation de l'application.

**Paramètres envisageables :** - Langue. - Thème clair ou sombre. -
Unité de distance. - Préférences de navigation. - Préférences de
notifications. - Gestion du cache. - État de synchronisation. - Version
de l'application.

Ces éléments sont des propositions UX à valider avec les exigences
fonctionnelles définitives.

### 3.21. Confidentialité et consentements

**Objectif :** permettre à l'utilisateur de comprendre et de gérer les
usages de ses données.

**Contenu :** - Explication de l'utilisation de la localisation pour la
navigation. - État du consentement à la contribution statistique. -
Possibilité de retirer le consentement facultatif. - Informations sur
les données collectées et leur utilisation. - Accès aux réglages de
permission du système lorsque nécessaire.

Les autorisations Android et le consentement à la contribution
statistique doivent rester deux notions distinctes dans l'interface.

### 3.22. Demande de suppression des données

**Objectif :** permettre à l'utilisateur de demander la suppression des
données concernées.

**Contenu :** - Explication de la demande. - Action de confirmation. -
État d'avancement de la demande.

**États à représenter :** - Créée. - En attente de transmission. - En
cours de transmission. - Échec de transmission. - Suppression confirmée.

La demande doit rester enregistrée localement tant que le serveur n'a
pas confirmé sa prise en compte, conformément au comportement prévu dans
la conception.

------------------------------------------------------------------------

## 4. Système de Toasts et messages temporaires

Les toasts servent à communiquer le résultat d'une action sans
interrompre le parcours de l'utilisateur.

### 4.1. Toasts de succès

  Événement                  Exemple de message
  -------------------------- -------------------------------------------
  Signalement envoyé         « Votre signalement a été envoyé. »
  Incident confirmé          « Votre confirmation a été enregistrée. »
  Itinéraire actualisé       « Votre itinéraire a été mis à jour. »
  Trajet enregistré          « Votre trajet a été enregistré. »
  Préférences sauvegardées   « Vos préférences ont été enregistrées. »

### 4.2. Toasts informatifs

  -----------------------------------------------------------------------
  Événement                           Exemple de message
  ----------------------------------- -----------------------------------
  Alternative disponible              « Un itinéraire alternatif est
                                      disponible. »

  Navigation interrompue              « La navigation a été interrompue.
                                      »

  Synchronisation en attente          « La synchronisation sera effectuée
                                      lorsque la connexion sera
                                      disponible. »

  Incident à vérifier                 « Ce signalement est en attente de
                                      vérification. »
  -----------------------------------------------------------------------

### 4.3. Toasts d'avertissement

  Événement                Exemple de message
  ------------------------ ---------------------------------------------
  GPS imprécis             « Votre position GPS est imprécise. »
  Connexion absente        « Connexion Internet indisponible. »
  Recommandation expirée   « Cette recommandation n'est plus à jour. »
  Reprise impossible       « La navigation ne peut pas être reprise. »

### 4.4. Toasts d'erreur

  -----------------------------------------------------------------------
  Événement                           Exemple de message
  ----------------------------------- -----------------------------------
  Envoi du signalement échoué         « Impossible d'envoyer le
                                      signalement. Réessayez. »

  Synchronisation échouée             « La synchronisation a échoué. »

  Chargement d'itinéraire échoué      « Impossible de charger les
                                      itinéraires. »

  Confirmation échouée                « Votre réponse n'a pas pu être
                                      enregistrée. »
  -----------------------------------------------------------------------

### 4.5. Durée et comportement

  Type                Durée indicative
  --------------- --------------------
  Succès                2 à 3 secondes
  Information       Environ 3 secondes
  Avertissement     Environ 4 secondes
  Erreur                4 à 5 secondes

**Règles UX :** - Éviter d'afficher plusieurs toasts simultanément. - Ne
pas afficher de toast à chaque mise à jour GPS. - Préférer une bannière
persistante ou une notification pour les événements importants. -
Ajouter une action « Réessayer » lorsqu'une erreur peut être corrigée
immédiatement. - Ne pas utiliser un toast comme seul moyen d'informer
l'utilisateur d'une opération critique.

------------------------------------------------------------------------

## 5. Éléments Hero et zones visuelles importantes

Dans cette application, un Hero est une zone visuelle qui attire
immédiatement l'attention sur l'information principale de l'écran.

  -----------------------------------------------------------------------
  Écran                               Élément Hero recommandé
  ----------------------------------- -----------------------------------
  Onboarding                          Illustration principale et promesse
                                      de la diapositive

  Accueil                             Carte interactive

  Recherche                           Barre de recherche et suggestions

  Comparaison des itinéraires         Carte de l'itinéraire recommandé

  Fiche de segment                    État du trafic et nom du segment

  Navigation active                   Instruction de prochaine manœuvre

  Recommandation alternative          Gain de temps estimé et itinéraire
                                      proposé

  Incident                            Type et état de l'incident

  Résumé de trajet                    Durée, distance et aperçu du
                                      parcours

  Profil                              Identité ou avatar de l'utilisateur
  -----------------------------------------------------------------------

La carte doit rester l'élément dominant de l'accueil et de la
navigation. Les informations secondaires peuvent être présentées dans
des cartes ou des Bottom Sheets.

------------------------------------------------------------------------

## 6. Composants UI réutilisables

Pour éviter de recréer les mêmes éléments sur plusieurs écrans, prévoir
une bibliothèque de composants communs.

### 6.1. Composants de base

-   `Button`
-   `IconButton`
-   `Input`
-   `SearchBar`
-   `Card`
-   `Badge`
-   `Divider`
-   `Avatar`
-   `Switch`
-   `Checkbox`
-   `Skeleton`
-   `Toast`
-   `ConfirmDialog`
-   `BottomSheet`

### 6.2. Composants métier

-   `TrafficMap`
-   `TrafficLegend`
-   `TrafficStatusBadge`
-   `RouteCard`
-   `RouteComparison`
-   `IncidentCard`
-   `IncidentTypeSelector`
-   `SegmentDetailsSheet`
-   `RecommendationCard`
-   `NavigationInstruction`
-   `TripSummaryCard`
-   `NotificationItem`
-   `ConsentCard`

### 6.3. Composants d'état

-   `LoadingState`
-   `EmptyState`
-   `ErrorState`
-   `OfflineBanner`
-   `GpsStatusBanner`
-   `SyncStatusIndicator`

Chaque composant doit gérer les états nécessaires : normal, sélectionné,
désactivé, chargement et erreur, lorsque cela a du sens.

------------------------------------------------------------------------

## 7. Dialogues, modales et Bottom Sheets

Prévoir les éléments suivants :

  -----------------------------------------------------------------------
  Composant                           Utilisation
  ----------------------------------- -----------------------------------
  `GpsPermissionModal`                Expliquer l'accès à la localisation

  `IncidentReportSheet`               Saisir un nouveau signalement

  `IncidentConfirmationDialog`        Confirmer une réponse à un incident

  `RouteRecommendationSheet`          Présenter une alternative
                                      d'itinéraire

  `SegmentDetailsSheet`               Afficher les détails d'un segment
                                      routier

  `EndNavigationDialog`               Confirmer la fin de la navigation

  `DeleteTripDialog`                  Confirmer la suppression d'un
                                      trajet

  `DeleteDataDialog`                  Confirmer une demande de
                                      suppression des données

  `OfflineStatusSheet`                Expliquer les limites du mode hors
                                      connexion

  `NotificationDetailsSheet`          Afficher le détail d'une
                                      notification, si nécessaire
  -----------------------------------------------------------------------

### 7.1. Comportement du Bottom Sheet de segment

Le Bottom Sheet de segment doit conserver ses trois positions :

-   **Réduite :** résumé du segment.
-   **Intermédiaire :** informations essentielles.
-   **Développée :** informations détaillées et actions.

Le changement de position doit être fluide. La carte doit rester visible
autant que possible et les gestes ne doivent pas entrer en conflit avec
les interactions cartographiques.

------------------------------------------------------------------------

## 8. États UX transversaux

Chaque écran connecté à une API, au GPS ou à une source de données doit
prévoir plusieurs états.

  -----------------------------------------------------------------------
  État                                Comportement attendu
  ----------------------------------- -----------------------------------
  Chargement                          Afficher un indicateur ou des
                                      placeholders

  Vide                                Expliquer pourquoi aucun contenu
                                      n'est affiché et proposer une
                                      action pertinente

  Erreur                              Expliquer le problème et proposer
                                      une nouvelle tentative si possible

  Hors connexion                      Signaler l'absence de réseau et les
                                      fonctionnalités encore disponibles

  GPS indisponible                    Expliquer que la position ne peut
                                      pas être obtenue

  GPS imprécis                        Indiquer que la position affichée
                                      est approximative

  Permission refusée                  Expliquer la fonctionnalité limitée
                                      et guider vers les réglages si
                                      nécessaire

  Synchronisation en attente          Montrer que les données restent en
                                      attente

  Synchronisation échouée             Indiquer l'échec et proposer une
                                      nouvelle tentative

  Données expirées                    Signaler que l'information n'est
                                      plus suffisamment récente

  Navigation interrompue              Afficher l'état de la navigation et
                                      les possibilités de reprise

  Navigation restaurée                Confirmer la reprise effective
  -----------------------------------------------------------------------

### 8.1. Exemples de messages pour les états vides

-   **Aucun itinéraire :** « Aucun itinéraire disponible pour le moment.
    Vérifiez votre connexion ou modifiez votre destination. »
-   **Aucun incident :** « Aucun incident signalé dans cette zone. »
-   **Historique vide :** « Vos trajets terminés apparaîtront ici. »

### 8.2. Exemple de bannière hors connexion

« Vous êtes hors connexion. Certaines informations de trafic peuvent ne
pas être à jour. »

------------------------------------------------------------------------

## 9. Organisation proposée du projet React Native + Expo

Une organisation par fonctionnalité facilite la maintenance et
l'évolution de l'application.

``` text
mobile/
└── src/
    ├── app/
    │   ├── navigation/
    │   │   ├── RootNavigator.tsx
    │   │   ├── MainTabNavigator.tsx
    │   │   └── NavigationStack.tsx
    │   └── screens/
    │
    ├── modules/
    │   ├── onboarding/
    │   │   ├── screens/
    │   │   └── components/
    │   ├── home/
    │   │   ├── screens/
    │   │   └── components/
    │   ├── navigation/
    │   │   ├── screens/
    │   │   └── components/
    │   ├── traffic/
    │   │   ├── screens/
    │   │   └── components/
    │   ├── incidents/
    │   │   ├── screens/
    │   │   └── components/
    │   ├── recommendations/
    │   ├── history/
    │   ├── notifications/
    │   ├── profile/
    │   └── privacy/
    │
    ├── components/
    │   ├── ui/
    │   │   ├── Button.tsx
    │   │   ├── Input.tsx
    │   │   ├── Card.tsx
    │   │   ├── Badge.tsx
    │   │   ├── Toast.tsx
    │   │   ├── Dialog.tsx
    │   │   └── BottomSheet.tsx
    │   └── layout/
    │
    ├── services/
    │   ├── gps/
    │   ├── maps/
    │   ├── notifications/
    │   └── synchronization/
    │
    ├── database/
    ├── hooks/
    ├── theme/
    ├── types/
    └── utils/
```

Cette structure est indicative. Les noms et la séparation des modules
pourront être ajustés selon l'architecture technique définitive.

------------------------------------------------------------------------

## 10. Ordre recommandé de réalisation

Pour construire l'interface progressivement, il est préférable de
développer les écrans par groupes fonctionnels.

### Phase 1 : Fondations UI

-   Splash Screen.
-   Onboarding.
-   Autorisations et consentements.
-   Thème clair et sombre.
-   Navigation principale.
-   Composants UI réutilisables.

### Phase 2 : Carte et trafic

-   Accueil et carte interactive.
-   Recherche de destination.
-   Résultats d'itinéraires.
-   Comparaison des itinéraires.
-   Fiche détaillée d'un segment routier.

### Phase 3 : Navigation

-   Navigation active.
-   Instructions de conduite.
-   Recommandation d'itinéraire alternatif.
-   Gestion des interruptions.
-   Restauration de navigation.
-   Résumé d'un trajet terminé.

### Phase 4 : Incidents

-   Liste des incidents.
-   Détail d'un incident.
-   Formulaire de signalement.
-   Confirmation ou contestation.

### Phase 5 : Historique et compte

-   Historique des trajets.
-   Détail d'un trajet.
-   Suppression d'un trajet.
-   Centre de notifications.
-   Profil et paramètres.

### Phase 6 : Confidentialité et robustesse

-   Gestion des consentements.
-   Demande de suppression des données.
-   États hors connexion.
-   États d'erreur et de synchronisation.
-   Tests des différents états UX.

------------------------------------------------------------------------

## 11. Priorités pour les premières maquettes

Les trois écrans qui structurent le plus fortement l'expérience sont :

1.  **Accueil avec carte :** c'est le point d'entrée et la vue
    principale du trafic.
2.  **Comparaison des itinéraires :** c'est là que l'utilisateur
    comprend les options proposées et choisit son parcours.
3.  **Navigation active :** c'est l'écran utilisé pendant le déplacement
    et celui qui doit être le plus simple à lire.

Il est recommandé de réaliser d'abord les wireframes de ces trois
écrans, puis de décliner les composants et les autres pages autour de
leurs règles visuelles.

## 12. Synthèse

L'interface mobile d'Ambotaka doit être conçue autour de la carte, de la
compréhension rapide du trafic et de la simplicité de navigation. Les
détails d'un segment, d'un incident ou d'une recommandation doivent
apparaître progressivement, sans encombrer l'écran principal.

La conception doit également traiter les situations moins visibles mais
essentielles : GPS imprécis, perte de réseau, données anciennes,
synchronisation en attente, navigation interrompue et gestion des
consentements.

La prochaine étape logique est de transformer cette description en
wireframes écran par écran, puis en maquettes visuelles avant de
commencer l'implémentation avec React Native et Expo.

---

# DOSSIER DE CONCEPTION VISUELLE DÉTAILLÉE

# Écran 01 : Accueil et carte principale

> **Statut :** proposition de conception visuelle à valider  
> **Plateforme cible :** application mobile Android avec React Native + Expo  
> **Priorité :** très élevée  
> **Écran concerné :** onglet « Carte »

Cette section approfondit la conception de l’écran d’accueil. Elle définit son wireframe, sa composition visuelle, ses variantes clair et sombre, les composants à développer, les interactions et les états à prendre en charge.

Les dimensions indiquées sont des repères de conception et non des dimensions fixes. L’interface doit s’adapter à la taille de l’écran, aux zones système Android et aux préférences d’accessibilité.

## 1. Objectifs de l’écran

L’écran d’accueil doit permettre à l’utilisateur de :

1. Voir immédiatement sa position sur la carte, lorsque le GPS est disponible.
2. Comprendre l’état général du trafic autour de lui.
3. Repérer les axes fluides, ralentis ou congestionnés.
4. Identifier les incidents signalés.
5. Rechercher une destination.
6. Accéder rapidement à son profil et à ses notifications.
7. Ouvrir la fiche détaillée d’un segment routier sans quitter la carte.

La carte est l’élément visuel dominant. Les commandes doivent rester discrètes afin de préserver la surface cartographique.

## 2. Architecture de l’écran

L’écran est organisé en quatre zones principales :

- **Zone supérieure :** en-tête, accès au profil et notifications.
- **Zone de recherche :** recherche de destination.
- **Zone cartographique :** carte, trafic, position, incidents et contrôles.
- **Zone inférieure :** légende compacte et navigation principale.

La fiche d’un segment routier s’affiche par-dessus la carte sous la forme d’un Bottom Sheet à trois positions. Elle ne constitue pas un nouvel écran de navigation.

## 3. Wireframe basse fidélité

Le wireframe suivant décrit la hiérarchie et la position relative des éléments. Il ne représente pas encore le rendu graphique final.

### 3.1. Wireframe par défaut

```text
┌─────────────────────────────────────┐
│  [Logo] Ambotaka       [Notif] [👤] │
│                                     │
│  ┌───────────────────────────────┐  │
│  │ 🔍  Où souhaitez-vous aller ? │  │
│  └───────────────────────────────┘  │
│                                     │
│                                     │
│             CARTE                   │
│                                     │
│       ━━━━━━━━                      │
│              ━━━━━━━━               │
│                       ●             │
│    ━━━━━━━                           │
│                 ⚠                   │
│                                     │
│                             [◎]     │
│                             [+]     │
│                             [-]     │
│                                     │
│  ┌───────────────────────────────┐  │
│  │ ● Fluide  ● Ralenti  ● Dense │  │
│  └───────────────────────────────┘  │
│                                     │
│  [Carte] [Trajets] [Incidents]      │
│  [Historique] [Profil]              │
└─────────────────────────────────────┘
```

### 3.2. Description des zones

| Zone | Position | Contenu |
|---|---|---|
| En-tête | Haut de l’écran | Logo, nom Ambotaka, notifications, profil |
| Recherche | Sous l’en-tête | Champ de destination |
| Carte | Zone centrale | Routes, trafic, position et incidents |
| Contrôles cartographiques | Côté droit de la carte | Recentrage et zoom, selon les capacités du moteur de carte |
| Légende | Bas de la carte | Signification des couleurs du trafic |
| Navigation | Bas de l’écran | Cinq onglets principaux |

La légende peut être réduite ou déplacée lorsque l’espace est limité. Elle ne doit pas masquer un incident ou une information importante.

## 4. Maquette haute fidélité : direction visuelle

### 4.1. Composition générale

L’écran doit donner une impression de clarté et de maîtrise, avec une carte très visible et des commandes flottantes bien séparées.

**En-tête**
- Hauteur indicative : 56 à 64 dp, hors zone système.
- Logo Ambotaka à gauche.
- Nom de l’application à côté du logo, si la largeur le permet.
- Icône de notifications avec badge de nombre non lu.
- Avatar ou icône de profil à droite.
- Fond uni, légèrement opaque si l’en-tête flotte au-dessus de la carte.

**Barre de recherche**
- Placée sous l’en-tête.
- Largeur presque complète, avec marges latérales régulières.
- Hauteur indicative : 48 à 54 dp.
- Icône de recherche à gauche.
- Texte indicatif : « Où souhaitez-vous aller ? »
- Icône d’effacement uniquement lorsqu’un texte est saisi.
- Fond de surface contrasté et ombre légère en thème clair.
- En thème sombre, surface distincte du fond sans halo excessif.

**Carte**
- Occupe tout l’espace restant entre la zone de recherche et la navigation inférieure.
- Affiche la position du conducteur sous forme d’un marqueur facilement identifiable.
- Utilise des lignes colorées pour représenter l’état du trafic.
- Affiche les incidents avec des marqueurs distincts des marqueurs de position.
- Préserve la lisibilité des noms de rues et des repères géographiques.

**Contrôles cartographiques**
- Bouton de recentrage sur la position actuelle.
- Contrôles de zoom uniquement si le moteur cartographique ne fournit pas une interaction de zoom suffisamment évidente.
- Boutons placés dans une colonne sur le côté droit, avec un espacement suffisant.
- Zone tactile minimale recommandée : 44 à 48 dp.

**Légende**
- Présentée dans une petite surface flottante au-dessus de la navigation inférieure.
- Affiche les catégories de trafic avec un libellé et un indicateur visuel.
- Peut être compacte par défaut et développée au toucher.

**Navigation inférieure**
- Cinq destinations : Carte, Trajets, Incidents, Historique et Profil.
- Icône et libellé pour chaque destination.
- Onglet Carte visuellement sélectionné.
- Respect des zones de sécurité Android.

### 4.2. Hiérarchie visuelle

L’ordre d’attention attendu est le suivant :

1. Carte et état du trafic.
2. Barre de recherche.
3. Position actuelle et incidents.
4. Contrôle de recentrage.
5. Légende.
6. Notifications et profil.
7. Navigation inférieure.

Les éléments ne doivent pas tous avoir le même poids visuel. La carte doit rester prioritaire.

## 5. Variantes de thème clair et sombre

Les deux thèmes doivent conserver la même structure, les mêmes interactions et la même hiérarchie. Seules les couleurs, les surfaces, les bordures et certains effets visuels changent.

### 5.1. Thème clair

| Élément | Style proposé |
|---|---|
| Fond général | `#F4F6F9` |
| Surface des commandes | `#FFFFFF` |
| Texte principal | `#1B2430` |
| Texte secondaire | `#737F8F` |
| Bordures | `#E3E8EF` |
| Action principale | `#2878F0` |
| Trafic fluide | `#17A673` |
| Trafic ralenti | `#F2A900` |
| Trafic dense | `#E34B4B` |
| Trafic inconnu | `#737F8F` |
| Barre de navigation | `#FFFFFF` |

**Rendu recherché :**
- Carte claire, avec des routes et des bâtiments faciles à distinguer.
- Surfaces blanches pour la recherche, la légende et les contrôles.
- Ombres légères pour détacher les commandes de la carte.
- Texte sombre et contrasté.

### 5.2. Thème sombre

| Élément | Style proposé |
|---|---|
| Fond général | `#101820` |
| Surface principale | `#182432` |
| Surface secondaire | `#223244` |
| Texte principal | `#F4F7FB` |
| Texte secondaire | `#AAB6C5` |
| Bordures | `#344457` |
| Action principale | `#5B9BFF` |
| Trafic fluide | `#32C48D` |
| Trafic ralenti | `#FFC247` |
| Trafic dense | `#FF6868` |
| Trafic inconnu | `#9AA7B7` |
| Barre de navigation | `#182432` |

**Rendu recherché :**
- Fond cartographique sombre si le fournisseur de carte le permet.
- Routes principales suffisamment visibles.
- Couleurs du trafic conservant un contraste fort.
- Surfaces flottantes légèrement plus claires que le fond.
- Éviter les ombres trop fortes ; utiliser plutôt des bordures ou des différences de surface.

### 5.3. Règles communes aux deux thèmes

- Ne pas utiliser uniquement la couleur pour transmettre l’état du trafic : associer une légende, un libellé ou une forme distincte lorsque c’est pertinent.
- Vérifier le contraste des textes et des icônes.
- Ne pas modifier la signification des couleurs entre les thèmes.
- Conserver le bleu principal pour les actions et la sélection.
- Adapter le style de la carte au thème lorsque le fournisseur cartographique le permet.
- Prévoir une préférence système « Automatique », en complément du choix clair ou sombre.

## 6. Composants de l’écran d’accueil

### 6.1. `HomeScreen`

**Responsabilité :** assembler les zones de l’écran et coordonner leur état.

**Données nécessaires :**
- État de chargement de la carte.
- Position actuelle.
- État GPS.
- État de connexion.
- Incidents visibles.
- Segments routiers et états de trafic disponibles.
- Nombre de notifications non lues.
- État du Bottom Sheet sélectionné.

`HomeScreen` ne doit pas contenir directement toute la logique métier. Les accès GPS, cartographiques et réseau doivent être isolés dans des hooks ou des services.

### 6.2. `HomeHeader`

**Contenu :**
- Logo.
- Nom Ambotaka.
- Bouton notifications.
- Bouton profil.

**Variantes :**
- Normal.
- Avec badge de notification.
- Compact sur petit écran.
- Fond opaque ou flottant selon le placement retenu.

**Interactions :**
- Appui sur les notifications : ouvrir le centre de notifications.
- Appui sur le profil : ouvrir l’espace Profil.

### 6.3. `DestinationSearchBar`

**Contenu :**
- Icône de recherche.
- Texte indicatif.
- Texte saisi.
- Bouton d’effacement lorsque nécessaire.

**Variantes :**
- Vide.
- Avec texte.
- Chargement.
- Désactivée.
- Erreur de recherche, si le message doit être présenté directement dans le composant.

**Interaction :**
- Appui : ouvrir l’écran de recherche.
- Effacement : vider la recherche.
- La saisie et les suggestions sont gérées dans l’écran de recherche, pas dans la carte principale.

### 6.4. `TrafficMap`

**Responsabilité :** afficher les informations géographiques et routières.

**Éléments représentés :**
- Fond de carte.
- Position actuelle.
- Segments routiers colorés.
- Marqueurs d’incidents.
- Itinéraire sélectionné, lorsqu’il existe.

**Interactions :**
- Déplacement et zoom de la carte.
- Sélection d’un segment.
- Sélection d’un incident.
- Recentrage sur la position actuelle.

Le composant doit transmettre les sélections à l’écran parent au lieu de gérer lui-même toute la navigation applicative.

### 6.5. `CurrentLocationMarker`

**Responsabilité :** représenter la position actuelle.

**Variantes :**
- Position précise.
- Position approximative.
- Position en cours d’acquisition.
- Position indisponible.

Le marqueur doit rester visuellement différent des incidents et des points de destination.

### 6.6. `MapControls`

**Contenu :**
- Bouton de recentrage.
- Boutons de zoom, si nécessaires.

**États :**
- Normal.
- Appuyé.
- Désactivé si l’action n’est pas possible.
- Position indisponible pour le recentrage.

### 6.7. `TrafficLegend`

**Contenu :**
- Fluide.
- Ralenti.
- Dense.
- Inconnu, si cet état est représenté sur la carte.

**Variantes :**
- Compacte.
- Développée.
- Thème clair.
- Thème sombre.

La légende doit être cohérente avec les couleurs réellement utilisées par les segments.

### 6.8. `MainTabBar`

**Onglets :**
- Carte.
- Trajets.
- Incidents.
- Historique.
- Profil.

**États :**
- Actif.
- Inactif.
- Avec indicateur de notification, si pertinent.

L’onglet actif doit être identifiable sans dépendre uniquement de la couleur.

### 6.9. `SegmentDetailsSheet`

Ce composant est ouvert lorsqu’un utilisateur sélectionne un segment routier.

Il possède trois positions :

- Réduite : état du trafic et identification du segment.
- Intermédiaire : informations essentielles.
- Développée : détails, observations, fraîcheur des données et incidents associés.

Le Bottom Sheet doit conserver la carte en arrière-plan et permettre à l’utilisateur de le fermer pour retrouver la vue complète.

## 7. Interactions et parcours utilisateur

### 7.1. Arrivée sur l’accueil

1. L’application ouvre l’onglet Carte.
2. L’écran initialise la carte.
3. Si l’autorisation de localisation est disponible, l’application demande ou récupère la position selon le cycle de vie prévu.
4. La carte se centre sur la position lorsque celle-ci est suffisamment fiable.
5. Les données de trafic et les incidents sont affichés lorsqu’ils sont disponibles.
6. L’utilisateur peut immédiatement déplacer la carte ou rechercher une destination.

**Important :** ne pas bloquer toute l’interface pendant l’acquisition du GPS. La carte doit pouvoir être consultée même si la position actuelle n’est pas encore disponible.

### 7.2. Recherche d’une destination

1. L’utilisateur appuie sur la barre de recherche.
2. L’écran de recherche s’ouvre.
3. L’utilisateur saisit une destination.
4. Les suggestions sont affichées.
5. L’utilisateur sélectionne un résultat.
6. L’application passe à l’étape de calcul et de comparaison des itinéraires.

### 7.3. Consultation d’un segment

1. L’utilisateur appuie sur un segment routier.
2. Le segment sélectionné est visuellement mis en évidence si le moteur cartographique le permet.
3. Le Bottom Sheet apparaît en position réduite.
4. L’utilisateur peut le faire glisser vers la position intermédiaire ou développée.
5. Il consulte les informations disponibles.
6. Il ferme le Bottom Sheet pour revenir à la carte.

### 7.4. Consultation d’un incident

1. L’utilisateur appuie sur un marqueur d’incident.
2. L’application ouvre la fiche ou le panneau de détail de l’incident.
3. Les informations disponibles sont présentées.
4. L’utilisateur peut revenir à la carte.

Le comportement exact du détail d’incident devra être harmonisé avec l’écran « Détail d’un incident » défini dans la description générale.

### 7.5. Recentrage

1. L’utilisateur appuie sur le bouton de recentrage.
2. Si une position fiable est disponible, la carte se recentre.
3. Si la position est en cours d’acquisition, un indicateur de chargement apparaît.
4. Si le GPS est indisponible, un message explicatif est affiché.

### 7.6. Navigation entre les onglets

- Appuyer sur Trajets ouvre l’espace des trajets.
- Appuyer sur Incidents ouvre la liste des incidents.
- Appuyer sur Historique ouvre l’historique.
- Appuyer sur Profil ouvre le profil.
- Appuyer sur Carte revient à la carte principale.

L’état de la carte peut être préservé lors d’un changement d’onglet, dans la mesure permise par l’architecture de navigation.

## 8. États détaillés de l’écran

L’accueil doit être conçu et testé dans les situations suivantes.

| Situation | Présentation attendue | Comportement |
|---|---|---|
| Carte chargée, GPS disponible | Carte centrée sur la position | Afficher trafic et incidents disponibles |
| Carte chargée, GPS en attente | Carte consultable sans position actuelle | Afficher un état discret d’acquisition |
| Permission GPS refusée | Carte consultable sans marqueur actuel | Expliquer la limitation et proposer l’accès aux réglages si pertinent |
| GPS imprécis | Marqueur visuellement approximatif | Ne pas présenter la position comme exacte |
| Réseau indisponible | Carte et données locales encore accessibles si disponibles | Afficher une bannière hors connexion |
| Trafic indisponible | Carte visible sans coloration trompeuse | Afficher « Données de trafic indisponibles » |
| Aucun incident | Carte sans marqueur d’incident | Ne pas afficher de message intrusif |
| Chargement des données | Indicateur discret | Garder les interactions cartographiques utiles disponibles |
| Erreur de chargement | Message non bloquant | Proposer de réessayer |
| Notifications non lues | Badge sur l’icône correspondante | Ouvrir le centre de notifications au toucher |
| Bottom Sheet ouvert | Carte partiellement visible | Conserver les contrôles utiles accessibles |

### 8.1. Bannière hors connexion

Texte proposé :

« Vous êtes hors connexion. Certaines informations de trafic peuvent ne pas être à jour. »

La bannière doit être visible sans recouvrir la barre de recherche ni les contrôles essentiels.

### 8.2. GPS indisponible

Texte proposé :

« Position indisponible. Vérifiez que la localisation est activée. »

Le message doit être accompagné d’une action adaptée, lorsque l’application peut guider l’utilisateur vers les paramètres du système.

### 8.3. Données de trafic indisponibles

Texte proposé :

« Les informations de trafic ne sont pas disponibles pour le moment. »

Dans ce cas, les routes ne doivent pas être colorées comme si leur état était connu. Utiliser un style neutre ou une indication explicite d’absence de données.

## 9. Règles de comportement et de présentation

- La carte reste l’arrière-plan principal de l’écran.
- La barre de recherche doit rester facilement accessible.
- Les contrôles cartographiques ne doivent pas couvrir les marqueurs importants.
- Les marqueurs d’incidents ne doivent pas être confondus avec la position actuelle.
- Les états inconnus ne doivent jamais être présentés comme un trafic fluide.
- Les mises à jour de trafic ne doivent pas provoquer de clignotement visuel.
- Les notifications ne doivent pas masquer les informations nécessaires à la lecture de la carte.
- Le Bottom Sheet doit respecter les trois positions définies.
- Les animations doivent rester courtes et fonctionnelles, sans détourner l’attention.
- Les actions importantes doivent fournir un retour visuel immédiat.

## 10. Accessibilité et ergonomie

- Prévoir des zones tactiles suffisamment grandes, idéalement autour de 44 à 48 dp au minimum.
- Utiliser des libellés accessibles pour les icônes seules.
- Vérifier les contrastes en thème clair et sombre.
- Ne pas transmettre les états du trafic uniquement par la couleur.
- Respecter les tailles de texte système lorsque possible.
- Éviter les textes trop petits sur les cartes flottantes.
- Éviter de placer les actions fréquentes dans les coins difficiles à atteindre.
- Prévoir des libellés compréhensibles pour les lecteurs d’écran.
- Ne pas déclencher une action importante uniquement par un geste difficile à découvrir.

## 11. Spécifications de données nécessaires

L’interface dépend des données suivantes. Les noms ci-dessous sont des noms fonctionnels indicatifs et ne constituent pas une définition des DTO ou des modèles backend.

| Donnée | Utilisation dans l’écran |
|---|---|
| Position actuelle | Marqueur et recentrage |
| Précision de position | Distinguer position précise et approximative |
| Segments routiers visibles | Dessiner les routes concernées |
| État du trafic | Colorer les segments |
| Horodatage de mise à jour | Évaluer la fraîcheur des informations |
| Niveau de confiance | Qualifier l’estimation si cette donnée est fournie |
| Incidents visibles | Placer les marqueurs |
| Notifications non lues | Afficher le badge |
| État de connexion | Afficher ou masquer la bannière hors connexion |

Si une donnée n’est pas fournie par les services, l’interface doit gérer son absence explicitement plutôt que fabriquer une valeur.

## 12. Critères d’acceptation de l’écran d’accueil

L’écran pourra être considéré comme prêt pour validation lorsque les points suivants seront vérifiés :

- [ ] L’utilisateur peut ouvrir l’application et accéder à la carte.
- [ ] La carte reste consultable sans autorisation GPS.
- [ ] La position actuelle est affichée uniquement lorsqu’elle est disponible.
- [ ] Une position imprécise est identifiable comme telle.
- [ ] Les états de trafic sont représentés de manière cohérente avec la légende.
- [ ] L’absence de données de trafic n’est pas confondue avec une circulation fluide.
- [ ] Les incidents sont visuellement distincts de la position actuelle.
- [ ] La barre de recherche ouvre le parcours de recherche.
- [ ] Le bouton de recentrage fonctionne lorsque la position est disponible.
- [ ] La fiche d’un segment s’ouvre au toucher.
- [ ] Le Bottom Sheet prend en charge ses trois positions.
- [ ] Les cinq onglets principaux sont accessibles.
- [ ] Le badge de notification reflète les notifications non lues lorsque cette donnée est disponible.
- [ ] Les états de chargement, d’erreur et hors connexion sont traités.
- [ ] Les thèmes clair et sombre sont cohérents.
- [ ] Les principaux éléments sont accessibles avec un lecteur d’écran.
- [ ] Les zones tactiles sont suffisamment grandes.

## 13. Décisions restant à valider

Les points suivants doivent être confirmés avant de figer la maquette haute fidélité :

1. **Style de carte :** carte claire/sombre native du fournisseur ou style cartographique personnalisé.
2. **Contrôles de zoom :** boutons visibles ou zoom uniquement par gestes.
3. **Légende :** toujours visible ou repliable.
4. **En-tête :** intégré dans une zone fixe ou flottant au-dessus de la carte.
5. **Notifications :** badge numérique ou simple point indicateur.
6. **Marqueurs d’incidents :** icônes par catégorie ou icône commune avec détail au toucher.
7. **Comportement après recentrage :** la carte reste centrée sur le conducteur ou repasse en mode exploration dès que l’utilisateur la déplace.

Ces décisions peuvent être prises pendant la revue du wireframe et de la première maquette haute fidélité.

## 14. Livrables visuels attendus pour cet écran

Le dossier de conception de l’accueil doit contenir les livrables suivants :

| Livrable | Contenu |
|---|---|
| Wireframe basse fidélité | Structure, hiérarchie et position des éléments |
| Maquette haute fidélité claire | Rendu détaillé du thème clair |
| Maquette haute fidélité sombre | Rendu détaillé du thème sombre |
| Planche de composants | Boutons, recherche, contrôles, légende, navigation et marqueurs |
| États et variantes | GPS, réseau, chargement, erreur, trafic indisponible et notifications |
| Spécification d’interactions | Actions, transitions et retours visuels |
| Critères d’acceptation | Liste de vérifications avant validation |

**Ordre de production recommandé :**

1. Valider le wireframe.
2. Valider les décisions ouvertes de la section 13.
3. Produire la maquette haute fidélité en thème clair.
4. Décliner le thème sombre.
5. Définir les variantes et les états des composants.
6. Valider les interactions.
7. Passer à l’écran suivant : recherche de destination.

---

# Écran 02 : Recherche de destination

> **Statut :** proposition de conception visuelle à valider  
> **Plateforme cible :** application mobile Android avec React Native + Expo  
> **Priorité :** très élevée  
> **Point d’entrée :** barre de recherche de l’écran Accueil  
> **Écran suivant :** résultats et comparaison des itinéraires

Cette section décrit la conception de l’écran de recherche de destination. L’objectif est de permettre à l’utilisateur de trouver rapidement un lieu, de choisir un résultat pertinent et de lancer ensuite la recherche d’itinéraires.

## 1. Objectifs de l’écran

L’utilisateur doit pouvoir :

1. Saisir le nom d’un lieu, d’une adresse ou d’un point d’intérêt.
2. Voir les suggestions correspondant à sa saisie.
3. retrouver rapidement une destination récente.
4. Choisir un résultat sans ambiguïté.
5. Comprendre les états de recherche : chargement, absence de résultat, erreur ou absence de réseau.
6. Revenir à la carte sans perdre inutilement son contexte.

La recherche doit être rapide, lisible et utilisable avec une seule main.

## 2. Structure de l’écran

L’écran se compose de cinq zones :

- **En-tête :** bouton retour et titre « Destination ».
- **Champ de recherche :** zone de saisie principale.
- **Suggestions :** résultats correspondant au texte saisi.
- **Destinations récentes :** raccourcis vers les lieux déjà recherchés, lorsqu’il n’y a pas de saisie active.
- **Zone de sélection :** action ou comportement permettant de choisir un résultat et de passer à l’étape suivante.

La carte peut être conservée en arrière-plan dans certaines variantes de conception, mais la priorité est donnée à la lisibilité de la liste de résultats.

## 3. Wireframe basse fidélité

### 3.1. État initial, champ vide

```text
┌─────────────────────────────────────┐
│  [←]       Destination              │
│                                     │
│  ┌───────────────────────────────┐  │
│  │ 🔍  Où souhaitez-vous aller ? │  │
│  └───────────────────────────────┘  │
│                                     │
│  DESTINATIONS RÉCENTES              │
│                                     │
│  ◷  Analakely, Antananarivo      >  │
│     Recherché récemment             │
│  ─────────────────────────────────  │
│  ◷  Ivandry, Antananarivo        >  │
│     Recherché récemment             │
│  ─────────────────────────────────  │
│  ◷  Anosy, Antananarivo          >  │
│     Recherché récemment             │
│                                     │
│                                     │
│                                     │
│                                     │
└─────────────────────────────────────┘
```

Les noms ci-dessus sont des exemples de contenu de maquette. Ils ne constituent pas une liste de lieux imposée au projet.

### 3.2. État avec saisie et suggestions

```text
┌─────────────────────────────────────┐
│  [←]       Destination              │
│                                     │
│  ┌───────────────────────────────┐  │
│  │ 🔍  Anala...                [×]│  │
│  └───────────────────────────────┘  │
│                                     │
│  RÉSULTATS                          │
│                                     │
│  📍  Analakely                      │
│      Antananarivo, Madagascar       │
│  ─────────────────────────────────  │
│  📍  Analamahitsy                   │
│      Antananarivo, Madagascar       │
│  ─────────────────────────────────  │
│  📍  Ankadifotsy                    │
│      Antananarivo, Madagascar       │
│                                     │
│                                     │
└─────────────────────────────────────┘
```

Les suggestions doivent être présentées sous forme de lignes tactiles. Chaque résultat comporte un nom principal et un contexte géographique secondaire lorsque celui-ci est fourni par le service de recherche.

### 3.3. État sans résultat

```text
┌─────────────────────────────────────┐
│  [←]       Destination              │
│                                     │
│  ┌───────────────────────────────┐  │
│  │ 🔍  destination inconnue    [×]│  │
│  └───────────────────────────────┘  │
│                                     │
│              [icône]               │
│                                     │
│       Aucun résultat trouvé        │
│                                     │
│  Vérifiez l’orthographe ou essayez  │
│  avec un autre nom de lieu.        │
│                                     │
│         [ Effacer la recherche ]    │
└─────────────────────────────────────┘
```

## 4. Maquette haute fidélité : direction visuelle

### 4.1. En-tête

- Bouton retour à gauche, avec une zone tactile confortable.
- Titre « Destination ».
- En-tête sobre, sans éléments décoratifs superflus.
- Le retour ramène à l’écran précédent, généralement la carte.

### 4.2. Champ de recherche

- Largeur presque complète, avec marges latérales régulières.
- Hauteur indicative : 52 à 56 dp.
- Icône de recherche à gauche.
- Texte indicatif : « Où souhaitez-vous aller ? »
- Bouton d’effacement à droite lorsque le champ contient du texte.
- Bordure ou fond distinct pour rendre le champ immédiatement identifiable.
- Le champ reçoit le focus lorsque l’écran s’ouvre, selon le comportement retenu pour le clavier.

**États visuels :**
- Vide et non focalisé.
- Vide et focalisé.
- Avec texte.
- Chargement des suggestions.
- Erreur.
- Désactivé, si une opération empêche temporairement la saisie.

### 4.3. Résultats de recherche

Chaque résultat est une ligne composée de :

- Icône de localisation.
- Nom du lieu en texte principal.
- Adresse ou contexte géographique en texte secondaire.
- Séparateur discret.
- Indicateur de sélection ou chevron uniquement si cela améliore la compréhension.

Le nom du lieu doit être plus visible que son adresse. Les résultats doivent avoir une hauteur suffisante pour être sélectionnés facilement.

### 4.4. Destinations récentes

Lorsque le champ est vide, afficher une section « Destinations récentes » si des recherches précédentes sont disponibles.

Chaque ligne peut présenter :
- Une icône d’historique.
- Le nom de la destination.
- Son contexte géographique.
- Une action facultative pour retirer l’entrée de la liste.

Si aucune destination récente n’est disponible, ne pas afficher une section vide.

### 4.5. Clavier

- Utiliser un clavier adapté à la saisie de texte et de noms de lieux.
- Prévoir une action de validation cohérente, par exemple « Rechercher ».
- Le clavier ne doit pas masquer le résultat sélectionné ni empêcher le défilement de la liste.
- Lorsque l’utilisateur sélectionne un résultat, le clavier peut être masqué avant le passage à l’étape suivante.

## 5. Variantes clair et sombre

### 5.1. Thème clair

| Élément | Style proposé |
|---|---|
| Fond | `#F4F6F9` |
| En-tête | `#FFFFFF` |
| Champ de recherche | `#FFFFFF` |
| Texte principal | `#1B2430` |
| Texte secondaire | `#737F8F` |
| Icônes | `#526174` |
| Séparateurs | `#E3E8EF` |
| Accent et sélection | `#2878F0` |
| Résultat sélectionné | `#EAF2FF` |

### 5.2. Thème sombre

| Élément | Style proposé |
|---|---|
| Fond | `#101820` |
| En-tête | `#182432` |
| Champ de recherche | `#223244` |
| Texte principal | `#F4F7FB` |
| Texte secondaire | `#AAB6C5` |
| Icônes | `#C1CCDA` |
| Séparateurs | `#344457` |
| Accent et sélection | `#5B9BFF` |
| Résultat sélectionné | `#203A5B` |

### 5.3. Règles communes

- Le résultat sélectionné doit être reconnaissable dans les deux thèmes.
- Le texte secondaire doit rester suffisamment contrasté.
- Les icônes ne doivent pas être le seul moyen de distinguer une destination récente d’un résultat de recherche.
- Les dimensions et la disposition restent identiques entre les deux thèmes.

## 6. Composants à développer

### 6.1. `DestinationSearchScreen`

**Responsabilité :** gérer l’écran de recherche et coordonner les composants.

**État fonctionnel indicatif :**
- Texte saisi.
- Résultats de recherche.
- Destinations récentes.
- État de chargement.
- État d’erreur.
- Résultat sélectionné.

La logique d’accès au service de recherche doit être séparée de la présentation.

### 6.2. `SearchHeader`

**Contenu :**
- Bouton retour.
- Titre « Destination ».

**Interactions :**
- Retour à l’écran précédent.

### 6.3. `DestinationSearchInput`

**Responsabilité :** saisir et effacer la requête.

**Variantes :**
- Vide.
- Focalisé.
- Avec texte.
- Chargement.
- Désactivé.

**Interactions :**
- Saisie du texte.
- Effacement de la requête.
- Déclenchement de la recherche selon la stratégie de saisie retenue.

### 6.4. `DestinationSuggestionList`

**Responsabilité :** afficher les résultats fournis par le service de recherche.

Chaque élément doit pouvoir recevoir :
- Un identifiant stable.
- Un nom.
- Une description ou adresse, si disponible.
- Les coordonnées, si elles sont fournies par le service.

Ne pas inventer de coordonnées ou d’adresses lorsque le service ne les retourne pas.

### 6.5. `DestinationSuggestionItem`

**Contenu :**
- Icône.
- Nom du lieu.
- Description secondaire.
- État sélectionné.

**Interaction :**
- Appui sur la ligne pour sélectionner la destination.

### 6.6. `RecentDestinationList`

**Responsabilité :** afficher les destinations récemment recherchées.

Les données doivent respecter les règles de conservation et de confidentialité définies pour le projet. La liste ne doit pas être confondue avec l’historique des trajets.

### 6.7. `RecentDestinationItem`

**Contenu :**
- Icône d’historique.
- Nom.
- Contexte géographique.
- Action facultative de suppression de l’entrée récente.

### 6.8. `SearchEmptyState`

**Contenu :**
- Illustration ou icône discrète.
- Titre « Aucun résultat trouvé ».
- Explication courte.
- Action pour effacer ou modifier la recherche.

### 6.9. `SearchLoadingState`

Afficher un indicateur de chargement ou des lignes placeholders. Éviter de remplacer brutalement toute la page si les résultats précédents peuvent rester visibles pendant l’actualisation.

### 6.10. `SearchErrorState`

Afficher un message compréhensible et une action « Réessayer » lorsque cela est pertinent.

## 7. Interactions et parcours utilisateur

### 7.1. Ouverture depuis l’accueil

1. L’utilisateur appuie sur la barre de recherche de l’accueil.
2. L’écran Recherche de destination s’ouvre.
3. Le champ de recherche devient disponible.
4. Les destinations récentes apparaissent si elles existent.
5. Le clavier s’ouvre automatiquement uniquement si ce comportement est retenu après validation UX.

### 7.2. Saisie d’une destination

1. L’utilisateur saisit un texte.
2. L’application attend un délai court après la dernière frappe avant de solliciter le service de recherche, afin d’éviter une requête à chaque caractère.
3. Les résultats précédents peuvent être conservés pendant le chargement, si cela ne crée pas de confusion.
4. Les nouvelles suggestions remplacent les anciennes lorsque la réponse correspond à la saisie actuelle.
5. Si aucun résultat n’est trouvé, afficher l’état vide.

Les réponses tardives d’une ancienne requête ne doivent pas remplacer les résultats correspondant à une saisie plus récente.

### 7.3. Sélection d’un résultat

1. L’utilisateur appuie sur une suggestion.
2. Le clavier est masqué.
3. La destination est transmise à l’étape de calcul des itinéraires.
4. L’écran de résultats et de comparaison des itinéraires s’ouvre lorsque les données nécessaires sont disponibles.

### 7.4. Sélection d’une destination récente

1. L’utilisateur appuie sur une destination récente.
2. L’application récupère les informations associées à cette destination.
3. Elle transmet la destination à l’étape de calcul des itinéraires.
4. Si les informations sont devenues invalides ou incomplètes, l’application demande une nouvelle résolution du lieu.

### 7.5. Effacement de la recherche

1. L’utilisateur appuie sur le bouton d’effacement.
2. Le texte saisi est supprimé.
3. Les suggestions disparaissent.
4. Les destinations récentes réapparaissent, si elles existent.

### 7.6. Retour à la carte

1. L’utilisateur appuie sur le bouton retour.
2. L’écran de recherche se ferme.
3. L’application revient à l’écran précédent.
4. La carte conserve son état autant que possible.

## 8. États UX à prévoir

| État | Présentation | Comportement |
|---|---|---|
| Initial | Champ vide et destinations récentes | Attendre une saisie ou une sélection |
| Saisie en cours | Texte dans le champ | Préparer ou déclencher la recherche |
| Chargement | Indicateur ou placeholders | Empêcher les réponses obsolètes de remplacer les résultats récents |
| Résultats disponibles | Liste de suggestions | Permettre la sélection |
| Aucun résultat | Message et action corrective | Inviter à modifier la recherche |
| Erreur réseau | Message explicatif | Proposer une nouvelle tentative |
| Hors connexion | Indication de l’indisponibilité du service | Afficher les destinations récentes si elles sont disponibles localement |
| Aucune destination récente | Pas de section récente | Garder l’écran simple |
| Sélection en cours | Retour visuel sur la ligne choisie | Empêcher les doubles sélections involontaires |
| Résultat incomplet | Informations partielles | Demander une résolution complémentaire si nécessaire |

### 8.1. Messages proposés

**Aucun résultat :**

« Aucun résultat trouvé. Vérifiez l’orthographe ou essayez un autre nom de lieu. »

**Erreur de recherche :**

« Impossible de rechercher cette destination pour le moment. Réessayez. »

**Hors connexion :**

« La recherche en ligne est indisponible. Vous pouvez choisir une destination récente si elle est disponible. »

**Chargement :**

« Recherche des destinations… »

## 9. Toasts associés à cet écran

Les toasts doivent être utilisés avec parcimonie. La plupart des états de recherche doivent être affichés directement dans l’écran.

| Événement | Message proposé | Type |
|---|---|---|
| Destination récente supprimée | « Destination retirée des recherches récentes. » | Succès |
| Recherche impossible | « La recherche n’a pas abouti. Réessayez. » | Erreur, seulement si un toast est plus adapté qu’un état intégré |
| Destination sélectionnée | Aucun toast nécessaire | — |

Ne pas afficher un toast à chaque nouvelle suggestion reçue. Ne pas afficher un toast pour « aucun résultat » si l’état vide est déjà visible.

## 10. Accessibilité et ergonomie

- Le champ de recherche doit posséder un libellé accessible.
- Le bouton d’effacement doit annoncer clairement son action.
- Chaque résultat doit être lisible par un lecteur d’écran avec son nom et son contexte.
- Les lignes de résultats doivent disposer d’une zone tactile confortable.
- Le contraste doit être vérifié dans les deux thèmes.
- Le clavier ne doit pas masquer les actions importantes.
- Les résultats ne doivent pas être distingués uniquement par leur icône ou leur couleur.
- Prévoir un état de focus visible pour les interactions compatibles.
- Les textes longs doivent pouvoir être tronqués proprement sans rendre deux résultats indiscernables.

## 11. Données nécessaires

Les champs suivants sont indicatifs. Ils doivent être adaptés au contrat réel du service de géocodage ou de recherche de lieux.

| Donnée | Utilisation |
|---|---|
| Identifiant du résultat | Identifier de manière stable une suggestion |
| Nom du lieu | Texte principal |
| Adresse ou contexte | Texte secondaire |
| Latitude et longitude | Définir la destination lorsque fournies |
| Type de lieu | Affichage complémentaire si utile |
| Requête d’origine | Associer le résultat à la saisie courante |
| Date de recherche récente | Organiser les destinations récentes si cette donnée est conservée |

La sélection d’un résultat doit transmettre une destination suffisamment identifiée au calcul d’itinéraire. Si les coordonnées ne sont pas disponibles, le système doit résoudre le lieu avant de lancer le calcul.

## 12. Critères d’acceptation

- [ ] L’écran s’ouvre depuis la barre de recherche de l’accueil.
- [ ] Le bouton retour ramène à l’écran précédent.
- [ ] Le champ accepte la saisie d’un nom de lieu ou d’une adresse.
- [ ] Le bouton d’effacement apparaît uniquement lorsque nécessaire.
- [ ] Les résultats correspondent à la requête actuelle.
- [ ] Une réponse ancienne ne remplace pas les résultats d’une requête plus récente.
- [ ] Chaque résultat présente un nom et un contexte géographique lorsque disponibles.
- [ ] Une destination peut être sélectionnée.
- [ ] La sélection transmet les données nécessaires au calcul d’itinéraire.
- [ ] Les destinations récentes sont affichées lorsqu’elles existent.
- [ ] La liste des destinations récentes n’est pas confondue avec l’historique des trajets.
- [ ] L’écran gère l’absence de résultat.
- [ ] L’écran gère le chargement et les erreurs.
- [ ] L’écran indique les limites de recherche hors connexion.
- [ ] Le clavier ne masque pas les résultats utiles.
- [ ] Les thèmes clair et sombre sont cohérents.
- [ ] Les composants disposent de libellés accessibles.
- [ ] Les zones tactiles sont suffisamment grandes.

## 13. Décisions restant à valider

Les points suivants doivent être confirmés avant de figer la maquette haute fidélité :

1. **Ouverture du clavier :** ouvrir automatiquement le clavier à l’arrivée ou attendre un toucher dans le champ.
2. **Déclenchement de recherche :** suggestions automatiques après une courte pause de saisie ou recherche uniquement après validation.
3. **Destinations récentes :** conserver un nombre limité d’entrées localement ou ne pas proposer cette fonctionnalité dans la première version.
4. **Suppression d’une entrée récente :** suppression immédiate ou confirmation.
5. **Sélection sur carte :** permettre ou non de choisir une destination en touchant directement la carte.
6. **Détail des résultats :** afficher uniquement le nom et l’adresse ou également une catégorie de lieu.
7. **Recherche hors connexion :** limiter l’écran aux destinations récentes disponibles localement ou proposer une autre méthode de sélection.

Ces décisions sont des points de revue UX. Elles ne doivent pas être considérées comme des exigences déjà validées.

## 14. Livrables visuels attendus

| Livrable | Contenu |
|---|---|
| Wireframe initial | Écran vide avec destinations récentes |
| Wireframe de recherche | Champ saisi et liste de suggestions |
| Wireframe sans résultat | État vide |
| Maquette haute fidélité claire | Rendu détaillé du thème clair |
| Maquette haute fidélité sombre | Rendu détaillé du thème sombre |
| Planche de composants | Champ, suggestion, destination récente, états de chargement et d’erreur |
| Spécification d’interactions | Saisie, effacement, sélection, retour et clavier |
| Critères d’acceptation | Vérifications fonctionnelles et visuelles |

**Ordre de production recommandé :**

1. Valider les trois wireframes.
2. Valider les décisions ouvertes de la section 13.
3. Produire la maquette haute fidélité claire.
4. Décliner le thème sombre.
5. Définir les variantes et états des composants.
6. Valider le comportement du clavier et de la liste de résultats.
7. Passer à l’écran suivant : résultats et comparaison des itinéraires.

---

# Écran 03 : Résultats et comparaison des itinéraires

> **Statut :** proposition de conception visuelle à valider  
> **Plateforme cible :** application mobile Android avec React Native + Expo  
> **Priorité :** très élevée  
> **Point d’entrée :** sélection d’une destination depuis l’écran Recherche  
> **Écran suivant :** navigation active

Cette étape présente les itinéraires calculés entre la position ou le point de départ choisi et la destination. L’interface doit aider l’utilisateur à comparer les propositions et à sélectionner un parcours.

Le moteur de recommandation d’Ambotaka repose sur une **approche multicritère**. L’interface doit donc rendre la comparaison compréhensible et expliquer, autant que les données disponibles le permettent, pourquoi un itinéraire est proposé.

Les critères exacts, leurs pondérations et leur mode de calcul relèvent de la spécification du moteur. La présente proposition ne fixe pas de formule ni de pondération supplémentaire.

## 1. Objectifs de l’écran

L’utilisateur doit pouvoir :

1. Visualiser sur la carte les itinéraires proposés.
2. Comparer les informations disponibles pour chaque itinéraire.
3. Identifier clairement l’itinéraire recommandé.
4. Comprendre les principaux éléments qui différencient les propositions.
5. Sélectionner un itinéraire.
6. Démarrer la navigation après confirmation.
7. Revenir à la recherche pour modifier la destination.

L’écran doit éviter de noyer l’utilisateur sous des indicateurs techniques. Les informations les plus utiles à la décision doivent être visibles immédiatement, tandis que les détails peuvent être présentés dans une zone développée.

## 2. Structure de l’écran

L’écran est organisé en quatre zones :

- **En-tête compact :** retour, destination choisie et accès éventuel à la modification du trajet.
- **Carte :** visualisation simultanée des itinéraires proposés.
- **Panneau de comparaison :** cartes ou lignes de comparaison des itinéraires.
- **Action principale :** sélectionner et lancer la navigation sur l’itinéraire choisi.

La carte reste visible au-dessus du panneau de comparaison. Le panneau peut être développé pour afficher davantage de détails.

## 3. Wireframes basse fidélité

### 3.1. État initial avec itinéraires disponibles

```text
┌─────────────────────────────────────┐
│ [←]  Itinéraires                    │
│      Vers : Destination choisie     │
│                                     │
│              CARTE                  │
│                                     │
│       ───── Itinéraire A             │
│       ━━━━━ Itinéraire B             │
│       - - - Itinéraire C             │
│                                     │
│                       [◎]           │
│                                     │
│ ┌─────────────────────────────────┐ │
│ │  Itinéraires proposés           │ │
│ │                                 │ │
│ │  ★ RECOMMANDÉ                   │ │
│ │  Itinéraire A                   │ │
│ │  24 min       8,2 km            │ │
│ │  Trafic : fluide à ralenti      │ │
│ │                                 │ │
│ │  Itinéraire B                   │ │
│ │  29 min       6,9 km            │ │
│ │  Trafic : informations...       │ │
│ │                                 │ │
│ │  Itinéraire C                   │ │
│ │  32 min       9,1 km            │ │
│ │  Trafic : informations...       │ │
│ │                                 │ │
│ │ [ Démarrer la navigation ]      │ │
│ └─────────────────────────────────┘ │
└─────────────────────────────────────┘
```

Les durées, distances et états de trafic de ce wireframe sont des exemples fictifs pour illustrer la disposition. Ils ne représentent pas des résultats réels ni des valeurs garanties par le système.

### 3.2. État avec un itinéraire alternatif sélectionné

```text
┌─────────────────────────────────────┐
│ [←]  Itinéraires                    │
│      Vers : Destination choisie     │
│                                     │
│              CARTE                  │
│                                     │
│       ───── Itinéraire A             │
│       █████ Itinéraire B             │
│       - - - Itinéraire C             │
│                                     │
│ ┌─────────────────────────────────┐ │
│ │  Itinéraire B                   │ │
│ │  29 min       6,9 km            │ │
│ │  Alternative sélectionnée      │ │
│ │                                 │ │
│ │  Comparer les critères          │ │
│ │  Durée          29 min          │ │
│ │  Distance       6,9 km          │ │
│ │  Trafic         Données...      │ │
│ │                                 │ │
│ │ [ Démarrer la navigation ]      │ │
│ └─────────────────────────────────┘ │
└─────────────────────────────────────┘
```

### 3.3. État sans itinéraire disponible

```text
┌─────────────────────────────────────┐
│ [←]  Itinéraires                    │
│      Vers : Destination choisie     │
│                                     │
│              CARTE                  │
│                                     │
│                                     │
│                                     │
│ ┌─────────────────────────────────┐ │
│ │                                 │ │
│ │       Aucun itinéraire trouvé   │ │
│ │                                 │ │
│ │  Nous n'avons pas pu calculer   │ │
│ │  de parcours pour cette         │ │
│ │  destination.                  │ │
│ │                                 │ │
│ │       [ Réessayer ]             │ │
│ │       [ Modifier destination ]  │ │
│ └─────────────────────────────────┘ │
└─────────────────────────────────────┘
```

## 4. Maquette haute fidélité : direction visuelle

### 4.1. En-tête

- Bouton retour à gauche.
- Titre « Itinéraires ».
- Destination sélectionnée en sous-titre, avec troncature propre si elle est longue.
- Action facultative pour modifier la destination.
- En-tête compact afin de laisser de la place à la carte.

### 4.2. Carte des itinéraires

La carte doit montrer les différents parcours entre le départ et la destination.

**Règles visuelles proposées :**
- Itinéraire sélectionné : trait bleu principal, plus épais.
- Itinéraires alternatifs : traits plus fins et moins dominants.
- Points de départ et d’arrivée : marqueurs distincts.
- Segments de trafic : couleurs cohérentes avec la légende globale d’Ambotaka, lorsque cette information est disponible.
- Incidents : marqueurs distincts des lignes d’itinéraires.

La distinction entre itinéraires ne doit pas dépendre uniquement de la couleur. L’épaisseur, le style de trait ou un indicateur de sélection doivent aussi contribuer à la compréhension.

La carte doit ajuster son cadrage pour rendre les itinéraires comparables visibles. Si plusieurs parcours se superposent, le système doit éviter de laisser croire qu’ils sont identiques lorsque leurs tracés diffèrent.

### 4.3. Panneau de comparaison

Le panneau inférieur contient :

- Un titre « Itinéraires proposés ».
- Le nombre d’itinéraires disponibles, si cette information est utile.
- Une liste de cartes d’itinéraires.
- Une action principale fixe ou facilement accessible.

Chaque carte doit présenter en priorité :
1. Le libellé de l’itinéraire.
2. La durée estimée.
3. La distance.
4. L’état du trafic, s’il est connu.
5. Le badge « Recommandé » pour la proposition retenue par le moteur.

Les informations qui ne sont pas disponibles ne doivent pas être remplacées par des valeurs inventées. Afficher « Non disponible » ou omettre le champ selon le contexte.

### 4.4. Carte d’itinéraire recommandé

L’itinéraire recommandé doit se distinguer clairement, sans rendre les autres options difficiles à consulter.

**Style proposé :**
- Bordure ou fond légèrement accentué.
- Badge « Recommandé ».
- Durée affichée en premier niveau.
- Distance en second niveau.
- Résumé concis des critères disponibles.

Ne pas afficher un badge « Le plus rapide » ou « Le plus court » à moins que les données du moteur justifient précisément cette affirmation.

### 4.5. Détails de comparaison

Un lien ou une action « Voir les détails » peut développer les informations disponibles pour comparer les itinéraires.

Les critères visibles peuvent inclure, selon les données réellement fournies :
- Durée estimée.
- Distance.
- État du trafic.
- Incidents présents sur le parcours.
- Fraîcheur des données.
- Niveau de confiance de l’estimation.

Cette liste est une proposition de présentation. Seuls les critères effectivement calculés ou retournés par le système doivent être affichés.

## 5. Variantes clair et sombre

### 5.1. Thème clair

| Élément | Style proposé |
|---|---|
| Fond général | `#F4F6F9` |
| Panneau de comparaison | `#FFFFFF` |
| Carte d’itinéraire | `#FFFFFF` |
| Texte principal | `#1B2430` |
| Texte secondaire | `#737F8F` |
| Bordures | `#E3E8EF` |
| Itinéraire sélectionné | `#2878F0` |
| Itinéraires alternatifs | Bleu-gris ou gris cartographique distinct |
| Badge recommandé | Fond bleu pâle, texte bleu foncé |
| Action principale | `#2878F0` |

### 5.2. Thème sombre

| Élément | Style proposé |
|---|---|
| Fond général | `#101820` |
| Panneau de comparaison | `#182432` |
| Carte d’itinéraire | `#223244` |
| Texte principal | `#F4F7FB` |
| Texte secondaire | `#AAB6C5` |
| Bordures | `#344457` |
| Itinéraire sélectionné | `#5B9BFF` |
| Itinéraires alternatifs | Tons clairs désaturés |
| Badge recommandé | Fond bleu profond, texte bleu clair |
| Action principale | `#5B9BFF` |

### 5.3. Règles communes

- L’itinéraire sélectionné doit être identifiable dans les deux thèmes.
- Les états du trafic conservent la même signification que sur l’écran d’accueil.
- Le badge recommandé doit rester lisible sans masquer les informations principales.
- Le contraste entre itinéraire sélectionné et alternatives doit être suffisant.
- Les couleurs de carte peuvent dépendre du style cartographique fourni par le moteur de carte.

## 6. Composants à développer

### 6.1. `RouteResultsScreen`

**Responsabilité :** assembler la carte, le panneau de comparaison et l’action de lancement.

**Données d’interface indicatives :**
- Destination sélectionnée.
- Point de départ.
- Liste des itinéraires.
- Identifiant de l’itinéraire recommandé, si le moteur en fournit un.
- Identifiant de l’itinéraire actuellement sélectionné.
- État du calcul.
- État de fraîcheur des données, si disponible.

La logique de calcul et de recommandation reste dans les services métier. L’écran ne doit pas recalculer lui-même le classement multicritère.

### 6.2. `RouteMap`

**Responsabilité :** visualiser les itinéraires sur la carte.

**Éléments :**
- Départ.
- Destination.
- Tracés des itinéraires.
- Tracé sélectionné.
- Incidents pertinents, lorsque disponibles.

**Interactions :**
- Ajustement du cadrage.
- Sélection d’un itinéraire depuis la carte, si cette interaction est retenue.
- Synchronisation de la sélection avec les cartes de comparaison.

### 6.3. `RouteComparisonSheet`

**Responsabilité :** afficher la liste des itinéraires et leurs informations comparatives.

**Variantes :**
- Réduite : résumé des options.
- Développée : comparaison détaillée.
- Chargement.
- Aucun résultat.
- Erreur.

Le comportement de ce panneau doit être cohérent avec les autres Bottom Sheets de l’application, sans être confondu avec la fiche de segment routier.

### 6.4. `RouteCard`

**Contenu :**
- Nom ou libellé de l’itinéraire.
- Durée estimée.
- Distance.
- Résumé du trafic, si disponible.
- Badge recommandé, si applicable.
- Indicateur de sélection.

**États :**
- Non sélectionné.
- Sélectionné.
- Recommandé.
- Recommandé et sélectionné.
- Informations partielles.

### 6.5. `RecommendedBadge`

**Responsabilité :** identifier la proposition recommandée par le moteur.

Le badge ne doit pas être attribué par l’interface selon une simple comparaison locale des durées. Il doit refléter la recommandation réellement fournie par le moteur multicritère.

### 6.6. `RouteCriteriaList`

**Responsabilité :** présenter les critères disponibles pour un itinéraire.

Chaque critère comprend :
- Un libellé.
- Une valeur ou un état.
- Une unité, si nécessaire.
- Une indication d’indisponibilité lorsque la donnée manque.

### 6.7. `RouteSelectionFooter`

**Contenu :**
- Résumé de l’itinéraire sélectionné.
- Bouton principal « Démarrer la navigation ».

Le bouton est désactivé lorsqu’aucun itinéraire valide n’est sélectionné ou lorsque le calcul n’est pas terminé.

### 6.8. `RouteResultsEmptyState`

**Contenu :**
- Icône discrète.
- Titre « Aucun itinéraire trouvé ».
- Explication.
- Action « Réessayer ».
- Action secondaire « Modifier la destination ».

### 6.9. `RouteResultsErrorState`

**Responsabilité :** expliquer une erreur de calcul ou de récupération des itinéraires et proposer une action adaptée.

## 7. Interactions et parcours utilisateur

### 7.1. Arrivée depuis la recherche

1. L’utilisateur sélectionne une destination.
2. L’application transmet la destination et le point de départ au service de calcul.
3. L’écran des itinéraires s’ouvre.
4. La carte affiche un état de chargement pendant le calcul.
5. Les itinéraires sont affichés à réception des résultats.
6. L’itinéraire recommandé est identifié si le moteur en a désigné un.
7. Le premier itinéraire sélectionné est mis en évidence sur la carte.

L’interface doit distinguer l’itinéraire recommandé de l’itinéraire actuellement sélectionné si ces deux états ne sont pas identiques.

### 7.2. Sélection d’un itinéraire dans une carte

1. L’utilisateur appuie sur une carte d’itinéraire.
2. La carte correspondante passe à l’état sélectionné.
3. Le tracé correspondant devient visuellement dominant.
4. Le panneau affiche les informations de cet itinéraire.
5. Le bouton principal reflète le parcours sélectionné.

### 7.3. Sélection depuis la carte

Si la sélection directe sur la carte est retenue :

1. L’utilisateur touche un tracé.
2. L’application identifie l’itinéraire correspondant.
3. La carte de comparaison associée devient sélectionnée.
4. Le panneau est actualisé.

Si les tracés se superposent et que la sélection est ambiguë, privilégier la sélection depuis les cartes d’itinéraire.

### 7.4. Consultation des critères

1. L’utilisateur ouvre « Voir les détails ».
2. La zone de comparaison s’agrandit.
3. Les critères disponibles sont affichés pour l’itinéraire sélectionné.
4. L’utilisateur peut sélectionner une autre proposition.
5. Les informations sont actualisées sans quitter l’écran.

### 7.5. Démarrage de la navigation

1. L’utilisateur sélectionne un itinéraire.
2. Il appuie sur « Démarrer la navigation ».
3. L’application vérifie que l’itinéraire sélectionné est encore exploitable.
4. Si les conditions sont réunies, l’écran de navigation active s’ouvre.
5. Si les données sont devenues obsolètes ou si une erreur empêche le démarrage, l’utilisateur en est informé.

Une confirmation supplémentaire ne doit être ajoutée que si elle répond à un besoin réel. Éviter une étape inutile entre la sélection et la navigation.

### 7.6. Retour à la recherche

1. L’utilisateur appuie sur le bouton retour.
2. L’écran de comparaison se ferme.
3. L’utilisateur retrouve l’écran précédent.
4. La destination peut être conservée afin d’éviter une nouvelle saisie.

## 8. États UX à prévoir

| État | Présentation | Comportement |
|---|---|---|
| Calcul en cours | Carte et panneau avec indicateur de chargement | Ne pas afficher de faux itinéraires |
| Résultats disponibles | Tracés et cartes d’itinéraire | Permettre la comparaison |
| Recommandation disponible | Badge « Recommandé » | Identifier la proposition du moteur |
| Aucun itinéraire | État vide | Proposer de réessayer ou modifier la destination |
| Erreur réseau | Message explicatif | Proposer une nouvelle tentative |
| Données de trafic absentes | Itinéraires affichés sans état de trafic inventé | Signaler l’indisponibilité |
| Données anciennes | Indication de fraîcheur insuffisante, si connue | Éviter de présenter l’information comme actuelle |
| Sélection en cours | Carte sélectionnée et tracé mis en évidence | Synchroniser carte et panneau |
| Itinéraire invalide | Message explicatif | Empêcher le démarrage |
| Démarrage en cours | Bouton avec indicateur de progression | Éviter les doubles appuis |
| Aucun itinéraire recommandé | Pas de badge recommandé | Présenter les options sans inventer un classement |

### 8.1. Messages proposés

**Calcul en cours :**

« Recherche des itinéraires… »

**Aucun itinéraire :**

« Aucun itinéraire disponible pour cette destination. Vous pouvez réessayer ou modifier votre destination. »

**Données de trafic indisponibles :**

« Les informations de trafic ne sont pas disponibles. La comparaison peut être limitée. »

**Données actualisées nécessaires :**

« Les informations de cet itinéraire ne sont plus à jour. Actualisez les résultats avant de continuer. »

**Erreur de calcul :**

« Impossible de calculer les itinéraires pour le moment. Réessayez. »

## 9. Toasts associés à cet écran

Les messages liés à un état important doivent être intégrés au panneau ou présentés sous forme de bannière. Les toasts sont réservés aux retours brefs.

| Événement | Message proposé | Type |
|---|---|---|
| Itinéraire sélectionné | Aucun toast nécessaire, utiliser un état visuel | — |
| Résultats actualisés | « Les itinéraires ont été actualisés. » | Succès |
| Échec d’actualisation | « Impossible d’actualiser les itinéraires. » | Erreur |
| Itinéraire devenu indisponible | Afficher une bannière ou un état intégré | Avertissement |
| Navigation démarrée | Le nouvel écran confirme le démarrage | — |

## 10. Accessibilité et ergonomie

- Chaque carte d’itinéraire doit être accessible comme un élément sélectionnable.
- L’état sélectionné doit être annoncé aux lecteurs d’écran.
- Le badge recommandé doit posséder un libellé accessible.
- Ne pas différencier les itinéraires uniquement par la couleur.
- Les durées et distances doivent être présentées avec leurs unités.
- Le bouton principal doit avoir une zone tactile confortable.
- Le panneau de comparaison doit rester utilisable avec les tailles de texte agrandies.
- Les informations secondaires peuvent être repliées, mais les informations essentielles doivent rester visibles.
- Les itinéraires superposés ne doivent pas rendre la sélection impossible.

## 11. Données nécessaires

Les champs suivants sont indicatifs et doivent être adaptés aux contrats réels du moteur de calcul et du moteur de recommandation.

| Donnée | Utilisation |
|---|---|
| Identifiant de l’itinéraire | Sélection et synchronisation |
| Géométrie du parcours | Tracé sur la carte |
| Durée estimée | Comparaison |
| Distance | Comparaison |
| État du trafic | Résumé du parcours si disponible |
| Incidents associés | Information complémentaire si disponible |
| Indication de fraîcheur | Qualifier l’actualité des données |
| Niveau de confiance | Qualifier l’estimation si fourni |
| Identifiant recommandé | Identifier la proposition du moteur |
| Critères ou explications disponibles | Expliquer la recommandation |
| État de validité | Autoriser ou empêcher le démarrage |

**Règle importante :** l’interface ne doit pas recalculer le score multicritère, inventer une pondération ou déduire une recommandation à partir d’un seul critère. Elle affiche le résultat et les explications fournis par le moteur.

## 12. Critères d’acceptation

- [ ] L’écran s’ouvre après la sélection d’une destination.
- [ ] Un état de chargement est affiché pendant le calcul.
- [ ] Les itinéraires disponibles sont dessinés sur la carte.
- [ ] Le départ et l’arrivée sont identifiables.
- [ ] Chaque itinéraire possède une carte de comparaison.
- [ ] Les durées et distances sont affichées lorsqu’elles sont disponibles.
- [ ] Les informations indisponibles ne sont pas remplacées par des valeurs inventées.
- [ ] L’itinéraire recommandé est identifié uniquement si le moteur le fournit.
- [ ] L’itinéraire sélectionné est visuellement distinct des autres.
- [ ] La sélection depuis le panneau met à jour la carte.
- [ ] La sélection depuis la carte, si elle est activée, met à jour le panneau.
- [ ] Les critères détaillés sont présentés uniquement lorsqu’ils sont disponibles.
- [ ] Le moteur multicritère reste la source de la recommandation.
- [ ] Le bouton de démarrage est désactivé en l’absence d’itinéraire valide.
- [ ] L’écran gère l’absence de résultat et les erreurs.
- [ ] Les données de trafic manquantes ou anciennes sont signalées.
- [ ] Les thèmes clair et sombre sont cohérents.
- [ ] Les éléments sont accessibles et les zones tactiles suffisantes.

## 13. Décisions restant à valider

Les points suivants doivent être confirmés avant de figer la maquette haute fidélité :

1. **Nombre d’itinéraires affichés :** afficher toutes les propositions disponibles ou limiter la liste à un nombre maximal dans l’interface.
2. **Panneau de comparaison :** panneau inférieur extensible ou liste occupant une page dédiée avec une carte réduite.
3. **Sélection sur la carte :** autoriser la sélection directe d’un tracé ou uniquement depuis les cartes de comparaison.
4. **Détails multicritères :** afficher les critères dans chaque carte ou dans une section « Détails » séparée.
5. **Position initiale :** sélectionner automatiquement l’itinéraire recommandé ou laisser l’utilisateur choisir.
6. **Actualisation :** proposer un bouton manuel ou actualiser automatiquement lorsque les données deviennent obsolètes.
7. **Lancement :** démarrer directement la navigation ou afficher un bref récapitulatif de confirmation.

Ces choix sont des décisions de conception à prendre avec les contraintes du moteur et les exigences fonctionnelles. Ils ne sont pas présumés validés.

## 14. Livrables visuels attendus

| Livrable | Contenu |
|---|---|
| Wireframe des résultats | Carte et liste des itinéraires |
| Wireframe de sélection | Itinéraire alternatif sélectionné |
| Wireframe sans résultat | État vide et actions |
| Maquette haute fidélité claire | Carte et panneau en thème clair |
| Maquette haute fidélité sombre | Carte et panneau en thème sombre |
| Planche de composants | RouteCard, badge, critères et bouton principal |
| Variantes | Recommandé, sélectionné, données partielles et chargement |
| Spécification d’interactions | Sélection, comparaison, actualisation et démarrage |
| Critères d’acceptation | Vérifications fonctionnelles et visuelles |

**Ordre de production recommandé :**

1. Valider les trois wireframes.
2. Valider les décisions ouvertes de la section 13.
3. Produire la maquette haute fidélité claire.
4. Décliner le thème sombre.
5. Définir les variantes et états des composants.
6. Valider les interactions entre carte et panneau.
7. Passer à l’écran suivant : navigation active.

---

# Écran 04 : Navigation active

> **Statut :** proposition de conception visuelle à valider  
> **Plateforme cible :** application mobile Android avec React Native + Expo  
> **Priorité :** critique  
> **Point d’entrée :** démarrage d’un itinéraire depuis l’écran Résultats  
> **Écran suivant :** résumé du trajet, ou recommandation d’itinéraire alternatif pendant la navigation

Cet écran accompagne l’utilisateur pendant son déplacement. Il doit présenter les informations utiles à la conduite avec une hiérarchie visuelle très claire, limiter les manipulations et laisser la carte occuper la majeure partie de l’espace.

La navigation doit rester compréhensible en un coup d’œil. Les informations détaillées, les actions secondaires et les réglages ne doivent jamais concurrencer l’instruction de conduite principale.

## 1. Objectifs de l’écran

L’utilisateur doit pouvoir :

1. Visualiser sa position et le tracé de l’itinéraire actif.
2. Comprendre la prochaine manœuvre à effectuer.
3. Consulter la distance avant cette manœuvre.
4. Voir le temps restant et l’heure d’arrivée estimée, lorsque disponibles.
5. Être informé d’un changement important sur le trajet.
6. Consulter une proposition d’itinéraire alternatif et décider de l’accepter ou non.
7. Interrompre ou terminer la navigation volontairement.
8. Comprendre les limites de navigation lorsque le GPS, le réseau ou les données cartographiques sont indisponibles.

## 2. Structure de l’écran

L’écran est organisé en cinq zones fonctionnelles :

- **Bandeau de prochaine manœuvre :** placé en haut, il indique l’action à effectuer et la distance restante avant celle-ci.
- **Carte de navigation :** zone centrale dominante, avec position courante, tracé actif, orientation et éléments routiers utiles.
- **Informations de trajet :** durée restante, heure d’arrivée estimée et distance restante.
- **Alertes contextuelles :** informations de trafic, incident, perte de précision GPS ou proposition d’alternative.
- **Contrôles de navigation :** accès aux actions secondaires et bouton permettant de terminer le trajet.

Les contrôles doivent rester discrets. L’utilisateur ne doit pas être obligé d’ouvrir plusieurs menus pour retrouver l’information essentielle.

## 3. Wireframes basse fidélité

### 3.1. État normal de navigation

```text
┌─────────────────────────────────────┐
│ ┌─────────────────────────────────┐ │
│ │  ↱  Tournez à droite             │ │
│ │     dans 250 m                  │ │
│ └─────────────────────────────────┘ │
│                                     │
│                                     │
│                CARTE                │
│                                     │
│          ───────●                   │
│                 │                   │
│                 │                   │
│                 └────────           │
│                                     │
│                         [◎]         │
│                                     │
│ ┌─────────────────────────────────┐ │
│ │  18 min      14:32      5,4 km  │ │
│ │  Temps      Arrivée    Distance │ │
│ │                                 │ │
│ │  [ Options ]      [ Terminer ]  │ │
│ └─────────────────────────────────┘ │
└─────────────────────────────────────┘
```

Les valeurs sont fictives et servent uniquement à illustrer la disposition.

### 3.2. État avec une alerte de trafic

```text
┌─────────────────────────────────────┐
│ ┌─────────────────────────────────┐ │
│ │  ↑  Continuez tout droit         │ │
│ │     sur 500 m                   │ │
│ └─────────────────────────────────┘ │
│                                     │
│ ┌─────────────────────────────────┐ │
│ │ ⚠ Ralentissement détecté        │ │
│ │   Une alternative est disponible│ │
│ └─────────────────────────────────┘ │
│                                     │
│                CARTE                │
│                                     │
│                                     │
│ ┌─────────────────────────────────┐ │
│ │  18 min      14:32      5,4 km  │ │
│ │                                 │ │
│ │  [ Options ]      [ Terminer ]  │ │
│ └─────────────────────────────────┘ │
└─────────────────────────────────────┘
```

L’alerte ne doit pas masquer l’instruction de conduite ni cacher une portion essentielle de la carte.

### 3.3. État GPS imprécis ou indisponible

```text
┌─────────────────────────────────────┐
│ ┌─────────────────────────────────┐ │
│ │  Position GPS imprécise         │ │
│ │  Recherche de votre position…   │ │
│ └─────────────────────────────────┘ │
│                                     │
│                CARTE                │
│       Dernière position fiable     │
│                                     │
│                                     │
│ ┌─────────────────────────────────┐ │
│ │  La navigation peut être        │ │
│ │  temporairement moins précise.  │ │
│ │                                 │ │
│ │  [ Réessayer ]                  │ │
│ └─────────────────────────────────┘ │
└─────────────────────────────────────┘
```

### 3.4. État de navigation interrompue

```text
┌─────────────────────────────────────┐
│              CARTE                  │
│                                     │
│       Dernière position connue      │
│                                     │
│                                     │
│ ┌─────────────────────────────────┐ │
│ │       Navigation interrompue    │ │
│ │                                 │ │
│ │  La progression du trajet est   │ │
│ │  momentanément suspendue.       │ │
│ │                                 │ │
│ │  [ Reprendre ]                  │ │
│ │  [ Terminer le trajet ]         │ │
│ └─────────────────────────────────┘ │
└─────────────────────────────────────┘
```

## 4. Maquette haute fidélité : direction visuelle

### 4.1. Bandeau de prochaine manœuvre

Le bandeau supérieur est l’élément le plus important après la carte.

**Contenu :**
- Icône représentant la manœuvre.
- Instruction courte : « Tournez à droite », « Continuez tout droit », « Prenez la sortie », etc.
- Distance avant la manœuvre.
- Nom de la voie ou de la rue si cette information est disponible.

**Règles visuelles :**
- Fond opaque ou suffisamment contrasté pour rester lisible sur tous les fonds de carte.
- Icône large et facilement reconnaissable.
- Instruction en texte principal.
- Distance en second niveau, mais toujours visible.
- Une seule instruction principale à la fois.

Si l’instruction est inconnue ou momentanément indisponible, afficher un état neutre plutôt qu’une indication supposée.

### 4.2. Carte de navigation

La carte occupe la majeure partie de l’écran.

**Éléments à afficher :**
- Position actuelle de l’utilisateur.
- Direction ou orientation de déplacement lorsque disponible.
- Tracé de l’itinéraire actif.
- Prochaine portion du trajet.
- Segments de circulation colorés lorsque les données de trafic existent.
- Incidents pertinents pour le trajet.
- Destination finale.

**Comportement proposé :**
- Cadrage centré sur la position courante.
- Orientation suivant le sens de déplacement, si le moteur cartographique le permet.
- Recentrage manuel par un bouton dédié.
- Possibilité de déplacer la carte pour consulter les environs.
- Retour au suivi automatique après une action de recentrage.

Le déplacement manuel de la carte ne doit pas être interprété comme une modification de l’itinéraire.

### 4.3. Panneau inférieur d’informations

Le panneau inférieur présente trois informations principales :

- Temps restant estimé.
- Heure d’arrivée estimée.
- Distance restante.

La durée doit être l’information la plus visible. Les autres valeurs sont secondaires.

**Règles :**
- Toujours afficher les unités.
- Mettre à jour les valeurs selon les données du système.
- Ne pas présenter une heure d’arrivée si l’estimation est indisponible.
- Signaler une estimation incertaine ou ancienne lorsque cela est nécessaire.
- Ne pas afficher une précision excessive qui donnerait une fausse impression de certitude.

### 4.4. Contrôles secondaires

Un bouton « Options » peut ouvrir un menu ou une feuille inférieure contenant uniquement les actions réellement nécessaires, par exemple :
- Afficher les détails du trajet.
- Recentrer la carte.
- Consulter les informations de trafic.
- Accéder aux paramètres de guidage, si ces paramètres sont définis dans le périmètre fonctionnel.

Le bouton « Terminer » doit être distinct et reconnaissable. Son activation doit ouvrir une confirmation pour éviter une fin de trajet accidentelle.

### 4.5. Alertes de trafic et recommandations

Une alerte contextuelle peut apparaître lorsqu’un événement affecte le trajet :

- Ralentissement.
- Incident signalé.
- Route bloquée.
- Travaux.
- Proposition d’un itinéraire alternatif.

L’alerte doit préciser le type d’événement et, lorsque disponible, sa distance par rapport à la position actuelle.

Une recommandation alternative ne doit pas remplacer silencieusement l’itinéraire actif. L’utilisateur doit pouvoir consulter les raisons principales de la proposition et choisir de l’accepter ou de la refuser.

## 5. Variantes clair et sombre

### 5.1. Thème clair

| Élément | Style proposé |
|---|---|
| Bandeau de manœuvre | `#FFFFFF` |
| Fond du panneau inférieur | `#FFFFFF` |
| Texte principal | `#1B2430` |
| Texte secondaire | `#737F8F` |
| Itinéraire actif | `#2878F0` |
| Position actuelle | Bleu accentué avec contour contrasté |
| Alerte trafic | Fond ambre pâle, texte foncé |
| Alerte critique | Fond rouge pâle, texte foncé |
| Bouton principal | `#2878F0` |

### 5.2. Thème sombre

| Élément | Style proposé |
|---|---|
| Bandeau de manœuvre | `#182432` |
| Fond du panneau inférieur | `#182432` |
| Texte principal | `#F4F7FB` |
| Texte secondaire | `#AAB6C5` |
| Itinéraire actif | `#5B9BFF` |
| Position actuelle | Bleu clair avec contour contrasté |
| Alerte trafic | Fond ambre sombre, texte clair |
| Alerte critique | Fond rouge sombre, texte clair |
| Bouton principal | `#5B9BFF` |

### 5.3. Règles communes

- Les instructions de conduite doivent rester très contrastées.
- Les couleurs de trafic conservent la même signification que sur les autres écrans.
- Les alertes doivent être différenciées par leur icône et leur texte, pas uniquement par leur couleur.
- Le panneau inférieur ne doit pas masquer une part excessive de la carte.
- Les thèmes doivent rester lisibles dans des conditions de luminosité variées.

## 6. Composants à développer

### 6.1. `ActiveNavigationScreen`

**Responsabilité :** orchestrer l’écran de guidage.

**Données d’interface indicatives :**
- Itinéraire actif.
- Position actuelle.
- Prochaine instruction.
- Durée restante.
- Distance restante.
- Heure d’arrivée estimée.
- État GPS.
- État réseau.
- Alertes et recommandations actives.
- État de navigation.

La logique de suivi GPS, de progression sur l’itinéraire et de recalcul doit rester dans des services ou modules métier dédiés.

### 6.2. `NextManeuverBanner`

**Contenu :**
- Icône de manœuvre.
- Instruction.
- Distance avant la manœuvre.
- Nom de voie éventuel.

**Variantes :**
- Instruction disponible.
- Instruction imminente.
- Instruction indisponible.
- Navigation interrompue.

### 6.3. `NavigationMap`

**Responsabilité :** afficher la carte et les éléments nécessaires au guidage.

**Éléments :**
- Position.
- Itinéraire actif.
- Destination.
- Incidents pertinents.
- Segments de trafic disponibles.

### 6.4. `CurrentLocationMarker`

**Responsabilité :** représenter la position courante.

Le marqueur doit permettre de distinguer :
- Position fiable.
- Position imprécise.
- Dernière position connue.

### 6.5. `NavigationProgressCard`

**Contenu :**
- Durée restante.
- Heure d’arrivée estimée.
- Distance restante.
- État de fraîcheur des estimations, si nécessaire.

### 6.6. `TrafficAlertBanner`

**Contenu :**
- Icône et catégorie de l’événement.
- Description courte.
- Distance ou emplacement relatif si disponible.
- Accès aux détails ou à une proposition alternative, le cas échéant.

### 6.7. `AlternativeRouteRecommendationSheet`

**Responsabilité :** présenter une proposition de changement d’itinéraire.

**Contenu indicatif :**
- Motif de la recommandation.
- Durée estimée du trajet actuel et du trajet alternatif, si disponibles.
- Différence estimée.
- Informations de trafic disponibles.
- Boutons « Accepter » et « Conserver mon itinéraire ».

Cette feuille doit expliquer la recommandation sans inventer les critères ou les gains.

### 6.8. `NavigationControls`

**Contenu :**
- Bouton de recentrage.
- Bouton « Options ».
- Bouton « Terminer ».

Les actions secondaires ne doivent pas prendre visuellement le dessus sur le guidage.

### 6.9. `NavigationStatusBanner`

**Responsabilité :** afficher les états qui affectent la fiabilité du guidage.

**Variantes :**
- GPS imprécis.
- GPS indisponible.
- Connexion perdue.
- Navigation interrompue.
- Reconnexion en cours.
- Reprise possible.

### 6.10. `EndNavigationDialog`

**Contenu :**
- Titre « Terminer la navigation ? »
- Résumé court.
- Action secondaire « Continuer la navigation ».
- Action principale « Terminer ».

La boîte de dialogue doit éviter une fermeture accidentelle du trajet.

## 7. Interactions et parcours utilisateur

### 7.1. Démarrage

1. L’utilisateur lance la navigation depuis l’écran de comparaison.
2. L’application initialise le suivi de position.
3. La carte affiche l’itinéraire actif.
4. Le bandeau présente la prochaine instruction disponible.
5. Le panneau inférieur affiche les estimations disponibles.
6. L’écran passe à l’état de navigation active lorsque les conditions nécessaires sont réunies.

Si le GPS n’est pas autorisé ou ne fournit pas de position exploitable, l’application doit expliquer la situation et ne pas simuler un suivi réel.

### 7.2. Progression sur le trajet

1. Le système reçoit les nouvelles positions.
2. La progression sur l’itinéraire est mise à jour.
3. La carte ajuste son cadrage selon le comportement retenu.
4. La prochaine instruction est actualisée.
5. Les estimations de durée et d’arrivée sont recalculées lorsque les données le permettent.

Les mises à jour fréquentes de position ne doivent pas déclencher de toast.

### 7.3. Recentrage de la carte

1. L’utilisateur déplace la carte.
2. Le suivi automatique peut être suspendu visuellement.
3. Il appuie sur le bouton de recentrage.
4. La carte revient sur la position courante.
5. Le suivi automatique reprend.

### 7.4. Consultation d’une alerte

1. Une alerte pertinente est détectée ou reçue.
2. Une bannière discrète apparaît.
3. L’utilisateur peut consulter les détails.
4. Si une alternative est proposée, il peut ouvrir sa présentation.
5. Il choisit d’accepter ou de conserver le trajet actuel.

### 7.5. Acceptation d’un itinéraire alternatif

1. L’utilisateur ouvre la recommandation.
2. Il consulte le motif et les informations disponibles.
3. Il appuie sur « Accepter ».
4. Le système vérifie que l’alternative est toujours valide.
5. L’itinéraire actif est remplacé si l’opération réussit.
6. La carte et les instructions sont actualisées.

En cas d’échec, conserver l’itinéraire actuel et afficher un message explicatif.

### 7.6. Terminer la navigation

1. L’utilisateur appuie sur « Terminer ».
2. La boîte de confirmation apparaît.
3. Il choisit « Continuer » ou « Terminer ».
4. Si le trajet est terminé volontairement, l’application arrête le guidage et ouvre le résumé approprié.

Ne pas confondre une fin volontaire avec une interruption technique ou une simple perte temporaire du GPS.

## 8. États UX à prévoir

| État | Présentation | Comportement |
|---|---|---|
| Initialisation | Carte et indicateur de préparation | Préparer le guidage |
| Navigation active | Instruction, carte et progression | Actualiser les informations |
| Manœuvre imminente | Instruction visuellement prioritaire | Mettre à jour la distance |
| GPS imprécis | Bannière d’avertissement | Qualifier la fiabilité de la position |
| GPS indisponible | Alerte intégrée | Suspendre les fonctions dépendantes de la position |
| Hors connexion | Bannière réseau | Conserver les informations locales utilisables |
| Trafic indisponible | Information discrète | Ne pas inventer d’état de circulation |
| Alternative disponible | Bannière ou feuille de recommandation | Laisser le choix à l’utilisateur |
| Recalcul en cours | Indicateur de progression | Éviter les doubles actions |
| Navigation interrompue | État persistant et actions de reprise | Permettre la restauration selon les règles du projet |
| Navigation reprise | Confirmation discrète | Reprendre le suivi si possible |
| Arrivée détectée | Message d’arrivée | Proposer le résumé du trajet |
| Fin volontaire | Confirmation puis résumé | Clôturer le trajet |

### 8.1. Messages proposés

**GPS imprécis :**

« Votre position est imprécise. Le guidage peut être moins fiable. »

**GPS indisponible :**

« Impossible de déterminer votre position. Vérifiez l’autorisation et le signal GPS. »

**Connexion perdue :**

« Connexion indisponible. Certaines informations de trafic peuvent ne pas être actualisées. »

**Recalcul en cours :**

« Actualisation de votre itinéraire… »

**Alternative disponible :**

« Un itinéraire alternatif est proposé. Consultez les différences avant de changer de parcours. »

**Navigation interrompue :**

« La navigation a été interrompue. Vous pouvez reprendre le trajet si les données nécessaires sont disponibles. »

**Arrivée :**

« Vous êtes arrivé à destination. »

## 9. Toasts associés à cet écran

Les informations critiques ne doivent pas dépendre d’un toast temporaire. Utiliser les bannières persistantes ou les panneaux intégrés pour les états qui nécessitent une action.

| Événement | Message proposé | Type |
|---|---|---|
| Recentrage réussi | Aucun toast nécessaire | — |
| Itinéraire alternatif accepté | « Nouvel itinéraire activé. » | Succès |
| Alternative devenue invalide | « Cet itinéraire n’est plus disponible. » | Avertissement |
| Reprise réussie | « Navigation reprise. » | Succès |
| Échec de reprise | « Impossible de reprendre la navigation. » | Erreur |
| Arrivée | Afficher un état d’arrivée dédié | — |
| Fin du trajet | Ouvrir le résumé | — |

Ne pas afficher de toast à chaque actualisation de position, de distance ou de durée.

## 10. Accessibilité et ergonomie

- L’instruction principale doit être lisible rapidement.
- L’icône de manœuvre doit être accompagnée d’un texte.
- Les boutons doivent disposer de zones tactiles confortables.
- Les alertes ne doivent pas masquer l’instruction de conduite.
- Les contrôles secondaires doivent être moins dominants que le guidage.
- Ne pas demander à l’utilisateur de lire de longs textes pendant le déplacement.
- Prévoir une taille de texte adaptable.
- Ne pas utiliser uniquement la couleur pour signaler un état.
- Éviter les interactions complexes qui demandent plusieurs manipulations.
- Les actions importantes doivent être confirmables et accessibles.

L’interface doit être conçue pour limiter la distraction. Les interactions de consultation détaillée sont à privilégier lorsque l’utilisateur est arrêté en sécurité.

## 11. Données nécessaires

Les champs suivants sont indicatifs et doivent être adaptés aux services réellement disponibles.

| Donnée | Utilisation |
|---|---|
| Identifiant du trajet actif | Identifier la session de navigation |
| Géométrie de l’itinéraire | Tracé sur la carte |
| Position courante | Afficher le marqueur et la progression |
| Précision de position | Qualifier la fiabilité GPS |
| Prochaine manœuvre | Instruction de guidage |
| Distance avant manœuvre | Compte à rebours de la prochaine instruction |
| Durée restante | Progression du trajet |
| Distance restante | Progression du trajet |
| Heure d’arrivée estimée | Information complémentaire |
| Incidents pertinents | Alertes sur le trajet |
| Informations de trafic | État des segments si disponible |
| Alternative proposée | Présentation d’un changement possible |
| État de navigation | Active, interrompue, reprise ou terminée |

Les valeurs affichées doivent provenir des services de navigation ou des données métier. L’interface ne doit pas fabriquer une position, une instruction ou une estimation.

## 12. Critères d’acceptation

- [ ] L’écran s’ouvre après le démarrage d’un itinéraire valide.
- [ ] La carte affiche la position courante lorsque disponible.
- [ ] L’itinéraire actif est clairement visible.
- [ ] La prochaine manœuvre est présentée dans un bandeau distinct.
- [ ] La distance avant la manœuvre est affichée lorsqu’elle est disponible.
- [ ] Le temps restant, la distance restante et l’heure d’arrivée sont affichés selon les données disponibles.
- [ ] Le bouton de recentrage restaure le suivi de la position.
- [ ] Le déplacement manuel de la carte ne modifie pas le trajet.
- [ ] Les alertes ne masquent pas les informations essentielles.
- [ ] Une recommandation alternative laisse le choix à l’utilisateur.
- [ ] L’acceptation d’une alternative vérifie sa validité.
- [ ] Une erreur de recalcul conserve l’itinéraire actif si celui-ci reste exploitable.
- [ ] Les états GPS et réseau sont gérés.
- [ ] La navigation interrompue présente des actions adaptées.
- [ ] La fin volontaire demande une confirmation.
- [ ] L’arrivée et la fin du trajet sont distinguées.
- [ ] Aucun toast n’est déclenché pour les mises à jour GPS ordinaires.
- [ ] Les thèmes clair et sombre sont cohérents.
- [ ] L’écran limite les distractions et reste lisible.

## 13. Décisions restant à valider

Les points suivants doivent être confirmés avant de figer la maquette haute fidélité :

1. **Orientation de la carte :** carte orientée vers le nord ou suivant le sens de déplacement par défaut.
2. **Panneau inférieur :** panneau compact fixe ou panneau extensible pour afficher davantage d’informations.
3. **Bouton Terminer :** toujours visible ou placé dans le menu Options.
4. **Alertes de trafic :** affichage de toutes les alertes pertinentes ou uniquement des événements qui affectent réellement le trajet.
5. **Alternative :** présentation sous forme de bannière compacte ou ouverture directe d’une Bottom Sheet.
6. **Mode hors connexion :** quelles informations de guidage doivent rester disponibles avec les données déjà chargées.
7. **Arrivée :** détection automatique uniquement ou possibilité de terminer manuellement si la détection échoue.

Ces choix sont des points de revue UX. Ils ne doivent pas être considérés comme des exigences déjà validées.

## 14. Livrables visuels attendus

| Livrable | Contenu |
|---|---|
| Wireframe normal | Navigation active sans alerte |
| Wireframe avec alerte | Événement trafic ou proposition alternative |
| Wireframe GPS dégradé | Position imprécise ou indisponible |
| Wireframe interrompu | État suspendu et reprise |
| Maquette haute fidélité claire | Guidage complet en thème clair |
| Maquette haute fidélité sombre | Guidage complet en thème sombre |
| Planche de composants | Instruction, carte, progression, alertes et contrôles |
| Variantes | Manœuvre imminente, GPS imprécis, hors ligne, alternative |
| Spécification d’interactions | Recentrage, alternative, interruption et fin |
| Critères d’acceptation | Vérifications fonctionnelles et visuelles |

**Ordre de production recommandé :**

1. Valider les wireframes de navigation.
2. Valider les décisions ouvertes de la section 13.
3. Produire la maquette haute fidélité claire.
4. Décliner le thème sombre.
5. Définir les variantes des alertes et des instructions.
6. Valider les interactions de navigation et de reprise.
7. Passer à l’écran suivant : résumé du trajet.

---

# Écran 05 : Résumé du trajet

> **Statut :** proposition de conception visuelle à valider  
> **Plateforme cible :** application mobile Android avec React Native + Expo  
> **Priorité :** importante  
> **Point d’entrée :** arrivée à destination ou fin volontaire d’un trajet  
> **Écran suivant :** détail d’un trajet dans l’historique

Cet écran clôt l’expérience de navigation en présentant à l’utilisateur un récapitulatif clair du trajet effectué. Il doit répondre rapidement à trois questions : quel parcours a été réalisé, combien de temps a-t-il duré et quelle distance a été parcourue ?

Le résumé doit rester factuel. Il ne doit afficher que les données effectivement collectées ou calculées par l’application. Une donnée indisponible ne doit pas être remplacée par une valeur fictive.

## 1. Objectifs de l’écran

L’utilisateur doit pouvoir :

1. Confirmer que le trajet est terminé.
2. Visualiser le parcours réalisé sur une carte.
3. Consulter la durée et la distance du trajet.
4. Identifier le point de départ et la destination.
5. Consulter les horaires de départ et d’arrivée lorsque disponibles.
6. Comprendre si le trajet s’est terminé normalement ou volontairement.
7. Accéder à l’historique des trajets.
8. Revenir à l’écran principal pour préparer un nouveau déplacement.

Le résumé n’a pas vocation à remplacer l’écran détaillé de l’historique. Il présente les informations essentielles immédiatement après le trajet, tandis que l’historique permettra de retrouver et consulter les trajets passés.

## 2. Structure de l’écran

L’écran est organisé en cinq zones :

- **En-tête de confirmation :** indique que le trajet est terminé.
- **Carte du parcours :** présente le départ, l’arrivée et le tracé effectivement parcouru, si celui-ci est disponible.
- **Informations principales :** durée totale et distance parcourue.
- **Détails complémentaires :** départ, arrivée, horaires et éventuelles informations utiles.
- **Actions finales :** consulter l’historique ou revenir à l’accueil.

La hiérarchie visuelle doit donner la priorité aux informations de synthèse. La carte apporte le contexte géographique sans prendre toute la place.

## 3. Wireframes basse fidélité

### 3.1. Résumé après une arrivée normale

```text
┌─────────────────────────────────────┐
│              [ Fermer ]             │
│                                     │
│             ✓                       │
│       Trajet terminé                │
│                                     │
│ ┌─────────────────────────────────┐ │
│ │                                 │ │
│ │           CARTE                 │ │
│ │      Départ ───── Arrivée       │ │
│ │                                 │ │
│ └─────────────────────────────────┘ │
│                                     │
│ ┌────────────────┬────────────────┐ │
│ │   28 min       │    7,6 km      │ │
│ │   Durée        │    Distance    │ │
│ └────────────────┴────────────────┘ │
│                                     │
│ Départ       Centre-ville           │
│ Arrivée      Destination            │
│ Début        14:02                  │
│ Fin          14:30                  │
│                                     │
│ [ Voir l'historique ]               │
│ [ Retour à l'accueil ]              │
└─────────────────────────────────────┘
```

Les valeurs et les lieux sont fictifs. Ils illustrent uniquement la composition du wireframe.

### 3.2. Résumé avec informations partielles

```text
┌─────────────────────────────────────┐
│             ✓                       │
│       Trajet terminé                │
│                                     │
│ ┌─────────────────────────────────┐ │
│ │        CARTE DISPONIBLE         │ │
│ └─────────────────────────────────┘ │
│                                     │
│ ┌────────────────┬────────────────┐ │
│ │   28 min       │  Non disponible│ │
│ │   Durée        │   Distance     │ │
│ └────────────────┴────────────────┘ │
│                                     │
│ Certaines informations du trajet    │
│ n'ont pas pu être récupérées.       │
│                                     │
│ [ Voir l'historique ]               │
│ [ Retour à l'accueil ]              │
└─────────────────────────────────────┘
```

Une information manquante doit être explicitement identifiée. L’écran ne doit pas afficher `0 km` si la distance n’a pas été calculée.

### 3.3. Résumé après une fin volontaire

```text
┌─────────────────────────────────────┐
│             Trajet terminé          │
│                                     │
│   Navigation arrêtée par            │
│   l'utilisateur                     │
│                                     │
│ ┌─────────────────────────────────┐ │
│ │       PARCOURS EFFECTUÉ         │ │
│ │       si disponible             │ │
│ └─────────────────────────────────┘ │
│                                     │
│ Durée enregistrée       12 min      │
│ Distance enregistrée    3,1 km      │
│                                     │
│ Le trajet a été clôturé avant      │
│ l'arrivée à la destination prévue. │
│                                     │
│ [ Voir l'historique ]               │
│ [ Retour à l'accueil ]              │
└─────────────────────────────────────┘
```

La formulation doit distinguer une arrivée à destination d'une fin volontaire avant l'arrivée. Les valeurs sont fictives.

## 4. Maquette haute fidélité : direction visuelle

### 4.1. En-tête de confirmation

**Contenu :**
- Icône de validation.
- Titre « Trajet terminé ».
- Sous-texte adapté à la manière dont le trajet s’est terminé.

**Variantes de texte :**
- Arrivée normale : « Vous êtes arrivé à destination. »
- Fin volontaire : « La navigation a été arrêtée. »
- Fin avec données partielles : « Le trajet est terminé. Certaines informations sont indisponibles. »

**Règles visuelles :**
- Icône de validation de taille modérée.
- Titre visible immédiatement.
- Couleur de succès réservée à une fin normale confirmée.
- Ne pas utiliser un message de succès si la clôture est due à une erreur technique non résolue.

### 4.2. Carte du parcours

La carte représente le parcours réellement effectué, et non simplement l’itinéraire initialement proposé.

**Éléments à afficher :**
- Point de départ.
- Point d’arrivée ou point de fin effective.
- Tracé parcouru, si disponible.
- Éventuellement la destination initialement prévue, si le trajet a été interrompu avant celle-ci.

**Règles :**
- Utiliser une vue cadrée sur l’ensemble du parcours.
- Différencier clairement départ et arrivée.
- Éviter les marqueurs redondants.
- Si la géométrie réellement parcourue n’est pas disponible, afficher le tracé prévu uniquement si son statut est clairement indiqué.
- Ne pas présenter le trajet prévu comme le trajet réellement parcouru.

La carte doit rester lisible sans interaction obligatoire. Un accès au détail pourra permettre une consultation plus approfondie.

### 4.3. Cartes statistiques

Deux indicateurs principaux sont affichés :

**Durée totale**
- Valeur mise en évidence.
- Format adapté à la durée : minutes ou heures et minutes.
- Libellé explicite.

**Distance parcourue**
- Valeur mise en évidence.
- Unité affichée.
- Arrondi cohérent avec la précision réelle des données.

Les statistiques complémentaires peuvent être ajoutées uniquement si elles sont disponibles et utiles, par exemple les horaires de départ et d’arrivée.

Ne pas ajouter de score, d'économie de temps, de consommation ou d'évaluation du conducteur sans exigence métier et données fiables correspondantes.

### 4.4. Détails du trajet

Présenter les informations sous forme de lignes compactes :

| Champ | Exemple de présentation |
|---|---|
| Départ | Nom du lieu ou adresse disponible |
| Destination | Destination prévue ou point d’arrivée réel |
| Heure de départ | Heure locale, si disponible |
| Heure de fin | Heure locale, si disponible |
| Statut | Arrivé ou terminé manuellement |

Si le trajet a été arrêté avant la destination, le libellé doit indiquer le point de fin réel lorsque celui-ci est connu.

### 4.5. Actions finales

Deux actions principales sont proposées :

- **Voir l’historique :** ouvre la liste des trajets enregistrés.
- **Retour à l’accueil :** revient à l’écran principal et à la carte.

Le retour à l’accueil doit être l’action la plus simple à identifier. L’accès à l’historique reste visible, mais secondaire.

## 5. Variantes clair et sombre

### 5.1. Thème clair

| Élément | Style proposé |
|---|---|
| Fond général | `#F4F6F9` |
| Carte de confirmation | `#FFFFFF` |
| Fond des statistiques | `#FFFFFF` |
| Texte principal | `#1B2430` |
| Texte secondaire | `#737F8F` |
| Icône de validation | `#17A673` |
| Tracé du parcours | `#2878F0` |
| Bouton principal | `#2878F0` |
| Bouton secondaire | Fond blanc, contour gris clair |

### 5.2. Thème sombre

| Élément | Style proposé |
|---|---|
| Fond général | `#101923` |
| Carte de confirmation | `#182432` |
| Fond des statistiques | `#182432` |
| Texte principal | `#F4F7FB` |
| Texte secondaire | `#AAB6C5` |
| Icône de validation | Vert clair |
| Tracé du parcours | `#5B9BFF` |
| Bouton principal | `#5B9BFF` |
| Bouton secondaire | Fond sombre, contour gris bleuté |

### 5.3. Règles communes

- Conserver une hiérarchie identique dans les deux thèmes.
- Garder les statistiques lisibles et bien espacées.
- Utiliser les couleurs de statut avec cohérence.
- Ne pas transmettre le statut uniquement par une couleur.
- Prévoir un contraste suffisant pour les textes secondaires.

## 6. Composants à développer

### 6.1. `TripSummaryScreen`

**Responsabilité :** assembler le résumé d’un trajet terminé.

**Données principales :**
- Résultat de clôture du trajet.
- Départ et destination.
- Durée.
- Distance.
- Horaires.
- Géométrie du parcours, si disponible.
- Identifiant du trajet enregistré.

### 6.2. `TripCompletionHeader`

**Responsabilité :** afficher la confirmation de fin.

**Variantes :**
- Arrivée à destination.
- Fin volontaire.
- Fin avec informations partielles.

### 6.3. `TripRoutePreview`

**Responsabilité :** afficher le parcours sur une carte non interactive ou avec interactions limitées.

**Éléments :**
- Départ.
- Point d’arrivée ou de fin.
- Tracé réellement parcouru.
- Éventuelle destination prévue.

### 6.4. `TripStatisticCard`

**Responsabilité :** afficher une statistique du trajet.

**Propriétés indicatives :**
- Libellé.
- Valeur.
- Unité.
- État de disponibilité.

Prévoir une présentation cohérente lorsque la valeur est inconnue.

### 6.5. `TripDetailsList`

**Responsabilité :** présenter les informations complémentaires.

**Éléments :**
- Départ.
- Destination.
- Heure de départ.
- Heure de fin.
- Statut du trajet.

### 6.6. `TripSummaryActions`

**Responsabilité :** afficher les actions de sortie.

**Actions :**
- Voir l’historique.
- Retour à l’accueil.

### 6.7. `TripSummaryUnavailableState`

**Responsabilité :** présenter le résumé lorsque certaines données sont absentes.

L’absence de géométrie ne doit pas empêcher l’affichage des autres informations disponibles.

## 7. Interactions et parcours utilisateur

### 7.1. Arrivée à destination

1. Le service de navigation détecte ou confirme l’arrivée.
2. La navigation active est clôturée.
3. Les données finales disponibles sont rassemblées.
4. Le résumé est affiché.
5. L’utilisateur consulte les informations.
6. Il peut ouvrir l’historique ou revenir à l’accueil.

La détection d’arrivée doit provenir du mécanisme de navigation. L’interface ne doit pas décider seule que l’utilisateur est arrivé.

### 7.2. Fin volontaire du trajet

1. L’utilisateur confirme la fin de la navigation.
2. Le système clôture le trajet.
3. Les données réellement collectées sont conservées selon les règles de gestion.
4. Le résumé indique que la navigation a été arrêtée avant ou sans confirmation d’arrivée, selon le statut disponible.
5. L’utilisateur peut consulter l’historique ou revenir à l’accueil.

### 7.3. Accès à l’historique

1. L’utilisateur appuie sur « Voir l’historique ».
2. L’application ouvre l’écran Historique.
3. Le trajet qui vient d’être terminé doit être disponible si son enregistrement a réussi.
4. Si l’enregistrement est en attente ou a échoué, afficher un état cohérent sans prétendre que le trajet est sauvegardé.

### 7.4. Retour à l’accueil

1. L’utilisateur appuie sur « Retour à l’accueil ».
2. L’application affiche l’écran principal.
3. La navigation terminée ne doit plus être présentée comme active.
4. La carte revient à son état d’accueil.

## 8. États UX à prévoir

| État | Présentation | Comportement |
|---|---|---|
| Chargement du résumé | Indicateur discret et structure réservée | Récupérer les données finales |
| Arrivée normale | Confirmation positive | Afficher le résumé complet disponible |
| Fin volontaire | Statut explicite | Présenter le parcours effectivement réalisé |
| Données partielles | Message d'information | Afficher les champs disponibles |
| Carte indisponible | Emplacement neutre avec explication | Conserver les statistiques |
| Enregistrement en cours | Indicateur de sauvegarde | Éviter une fausse confirmation |
| Enregistrement réussi | Confirmation discrète | Permettre l'accès à l'historique |
| Échec d'enregistrement | Message explicite et action adaptée | Ne pas prétendre que le trajet est sauvegardé |
| Résumé indisponible | Message d'erreur | Proposer le retour à l'accueil |

### 8.1. Messages proposés

**Arrivée normale :**

« Vous êtes arrivé à destination. Voici le résumé de votre trajet. »

**Fin volontaire :**

« La navigation a été arrêtée. Le résumé présente les données disponibles jusqu’à la fin du trajet. »

**Informations partielles :**

« Certaines informations du trajet n’ont pas pu être récupérées. »

**Enregistrement en cours :**

« Enregistrement du trajet… »

**Échec d’enregistrement :**

« Le trajet n’a pas pu être enregistré dans l’historique. »

**Carte indisponible :**

« Le parcours ne peut pas être affiché pour le moment. Les autres informations restent disponibles. »

## 9. Toasts associés à cet écran

| Événement | Message proposé | Type |
|---|---|---|
| Enregistrement réussi | « Trajet ajouté à l’historique. » | Succès |
| Enregistrement échoué | « Impossible d’enregistrer le trajet. » | Erreur |
| Ouverture de l’historique | Aucun toast nécessaire | — |
| Retour à l’accueil | Aucun toast nécessaire | — |

Les informations essentielles doivent rester visibles dans l’écran. Un toast ne doit pas être le seul moyen de signaler une erreur d’enregistrement.

## 10. Accessibilité et ergonomie

- Le statut de fin doit être explicite.
- Les deux statistiques principales doivent être faciles à repérer.
- Les unités doivent toujours accompagner les valeurs.
- Les informations manquantes doivent être expliquées.
- Les actions finales doivent avoir des libellés précis.
- Les zones tactiles doivent être suffisamment grandes.
- Les textes secondaires doivent rester lisibles.
- Le statut ne doit pas être communiqué uniquement par la couleur.
- Les informations géographiques doivent être compréhensibles sans dépendre exclusivement de la carte.
- Prévoir une mise en page adaptée aux petits écrans.

## 11. Données nécessaires

| Donnée | Utilisation |
|---|---|
| Identifiant du trajet | Retrouver le trajet dans l'historique |
| Statut final | Distinguer arrivée et fin volontaire |
| Point de départ | Présenter l'origine |
| Destination prévue | Rappeler la destination choisie |
| Point de fin réel | Identifier l'endroit où le trajet s'est terminé |
| Heure de départ | Calculer ou présenter la période du trajet |
| Heure de fin | Présenter la fin du trajet |
| Durée | Statistique principale |
| Distance parcourue | Statistique principale |
| Géométrie parcourue | Tracer le parcours sur la carte |
| État d'enregistrement | Informer sur la disponibilité dans l'historique |

La durée et la distance doivent être issues des données de suivi ou du service métier retenu. Si une valeur ne peut pas être calculée de manière fiable, elle doit être indiquée comme indisponible.

La géométrie réellement parcourue et l'itinéraire initialement proposé sont deux informations distinctes. Le modèle de données et l'interface doivent préserver cette distinction.

## 12. Critères d'acceptation

- [ ] Le résumé apparaît après la clôture d'un trajet.
- [ ] L'écran distingue une arrivée normale d'une fin volontaire.
- [ ] La durée est affichée si elle est disponible.
- [ ] La distance est affichée si elle est disponible.
- [ ] Les unités sont visibles.
- [ ] Le départ et la destination sont présentés lorsque connus.
- [ ] Les horaires sont affichés uniquement s'ils sont disponibles.
- [ ] La carte représente le parcours réellement effectué lorsque sa géométrie est disponible.
- [ ] Le parcours prévu n'est pas présenté comme le parcours réellement parcouru.
- [ ] Une donnée absente n'est pas remplacée par zéro ou par une valeur fictive.
- [ ] L'indisponibilité de la carte ne bloque pas l'affichage des statistiques.
- [ ] L'état d'enregistrement est communiqué correctement.
- [ ] L'accès à l'historique fonctionne après un enregistrement réussi.
- [ ] Le retour à l'accueil ferme l'état de navigation active.
- [ ] Les thèmes clair et sombre sont cohérents.
- [ ] L'écran reste utilisable sur les petits formats.

## 13. Décisions restant à valider

1. **Carte du résumé :** carte statique intégrée ou carte interactive permettant de zoomer et déplacer le parcours.
2. **Détails affichés :** conserver uniquement durée, distance et horaires ou ajouter d'autres indicateurs.
3. **Fin volontaire :** afficher systématiquement le point de fin réel lorsque celui-ci est disponible.
4. **Enregistrement :** attendre la confirmation de sauvegarde avant d'autoriser l'accès à l'historique ou permettre une navigation immédiate avec sauvegarde en arrière-plan.
5. **Résumé minimal :** comportement à adopter si seules la durée et les informations de départ sont disponibles.
6. **Destination non atteinte :** formulation exacte lorsque le trajet est arrêté avant la destination prévue.

Ces éléments sont des propositions à valider et non des décisions déjà confirmées.

## 14. Livrables visuels attendus

| Livrable | Contenu |
|---|---|
| Wireframe arrivée normale | Confirmation, carte et statistiques |
| Wireframe fin volontaire | Statut de fin avant destination |
| Wireframe données partielles | Champs indisponibles et message explicatif |
| Maquette haute fidélité claire | Résumé complet en thème clair |
| Maquette haute fidélité sombre | Résumé complet en thème sombre |
| Planche de composants | En-tête, carte, statistiques, détails et actions |
| Variantes | Chargement, sauvegarde, erreur et carte indisponible |
| Spécification d'interactions | Historique et retour à l'accueil |
| Critères d'acceptation | Vérifications fonctionnelles et visuelles |

**Ordre de production recommandé :**

1. Valider les wireframes et la distinction entre arrivée et fin volontaire.
2. Valider les informations réellement disponibles dans le modèle de trajet.
3. Produire la maquette haute fidélité claire.
4. Décliner le thème sombre.
5. Concevoir les variantes de données partielles et d'enregistrement.
6. Passer à l'écran suivant : Historique des trajets.

---

# Écran 06 : Historique des trajets

> **Statut :** proposition de conception visuelle à valider  
> **Plateforme cible :** application mobile Android avec React Native + Expo  
> **Priorité :** importante  
> **Point d’entrée :** onglet « Historique » de la navigation principale ou action depuis le résumé d’un trajet  
> **Écran suivant :** détail d’un trajet historique

Cet écran permet à l’utilisateur de retrouver les déplacements précédemment enregistrés. Il doit faciliter la consultation des trajets récents, la recherche d’un déplacement et l’accès à son récapitulatif détaillé.

L’historique est une collection de trajets terminés et enregistrés. Il ne doit pas être confondu avec les destinations récemment recherchées : une destination recherchée n’est pas nécessairement un trajet effectué.

## 1. Objectifs de l’écran

L’utilisateur doit pouvoir :

1. Consulter la liste de ses trajets enregistrés.
2. Identifier rapidement chaque trajet grâce à son départ, sa destination et sa date.
3. Consulter les principales statistiques d’un trajet.
4. Retrouver un trajet récent ou plus ancien.
5. Filtrer les trajets selon une période, si cette fonctionnalité est retenue.
6. Ouvrir le détail d’un trajet.
7. Comprendre lorsqu’aucun trajet n’a encore été enregistré.
8. Comprendre pourquoi certains trajets ne sont pas disponibles.

L’écran doit privilégier la consultation et la navigation vers le détail. Les opérations de suppression ou de gestion des données ne doivent pas encombrer la liste principale.

## 2. Structure de l’écran

L’écran est organisé en quatre zones :

- **En-tête :** titre « Historique » et éventuelle action de recherche.
- **Filtres :** période ou critères de consultation, uniquement si leur utilité est confirmée.
- **Liste des trajets :** éléments classés du plus récent au plus ancien.
- **Navigation principale :** barre d’onglets persistante, avec l’onglet Historique sélectionné.

Chaque élément de la liste doit afficher suffisamment d’informations pour identifier un trajet sans ouvrir son détail.

## 3. Wireframes basse fidélité

### 3.1. Historique contenant plusieurs trajets

```text
┌─────────────────────────────────────┐
│ Historique                   [⌕]    │
│                                     │
│ [ Tous ] [ 7 jours ] [ 30 jours ]   │
│                                     │
│ RÉCEMMENT                           │
│ ┌─────────────────────────────────┐ │
│ │ Départ A  →  Destination A      │ │
│ │ Aujourd'hui · 14:02             │ │
│ │ 28 min             7,6 km    >  │ │
│ └─────────────────────────────────┘ │
│                                     │
│ ┌─────────────────────────────────┐ │
│ │ Départ B  →  Destination B      │ │
│ │ Hier · 08:15                    │ │
│ │ 35 min             9,2 km    >  │ │
│ └─────────────────────────────────┘ │
│                                     │
│ PLUS ANCIENS                        │
│ ┌─────────────────────────────────┐ │
│ │ Départ C  →  Destination C      │ │
│ │ 10 décembre · 17:40             │ │
│ │ 19 min             4,8 km    >  │ │
│ └─────────────────────────────────┘ │
│                                     │
│ Carte  Trajets  Incidents  Historique│
│                         Profil      │
└─────────────────────────────────────┘
```

Les lieux, dates et valeurs sont fictifs. Ils illustrent uniquement la disposition.

### 3.2. Historique vide

```text
┌─────────────────────────────────────┐
│ Historique                          │
│                                     │
│                                     │
│              [ Icône ]              │
│                                     │
│       Aucun trajet enregistré       │
│                                     │
│ Vos déplacements terminés et        │
│ enregistrés apparaîtront ici.       │
│                                     │
│       [ Voir la carte ]             │
│                                     │
│                                     │
│ Carte  Trajets  Incidents  Historique│
│                         Profil      │
└─────────────────────────────────────┘
```

### 3.3. Résultat de recherche sans correspondance

```text
┌─────────────────────────────────────┐
│ Historique                          │
│ ┌─────────────────────────────────┐ │
│ │ Rechercher un lieu...       [×] │ │
│ └─────────────────────────────────┘ │
│                                     │
│                                     │
│       Aucun trajet correspondant    │
│                                     │
│ Vérifiez le nom du lieu ou          │
│ modifiez votre recherche.           │
│                                     │
│       [ Effacer la recherche ]      │
│                                     │
└─────────────────────────────────────┘
```

### 3.4. Chargement et erreur

```text
┌─────────────────────────────────────┐
│ Historique                          │
│                                     │
│ ┌─────────────────────────────────┐ │
│ │       Chargement…               │ │
│ └─────────────────────────────────┘ │
│                                     │
│                                     │
│ En cas d'erreur :                   │
│ Impossible de charger l'historique. │
│                                     │
│       [ Réessayer ]                 │
└─────────────────────────────────────┘
```

## 4. Maquette haute fidélité : direction visuelle

### 4.1. En-tête

**Contenu :**
- Titre « Historique ».
- Icône de recherche.
- Éventuellement une action de filtre, si les filtres sont validés.

**Règles visuelles :**
- Titre aligné à gauche.
- Actions secondaires compactes.
- Pas de grand bandeau qui réduirait inutilement l’espace disponible pour la liste.
- L’en-tête doit rester cohérent avec les autres écrans principaux.

### 4.2. Filtres de période

Une rangée de filtres peut être proposée sous l’en-tête :

- Tous.
- 7 derniers jours.
- 30 derniers jours.

Ces filtres sont une proposition UX et restent à valider. Ils ne doivent être affichés que si le produit définit clairement leur comportement et leur périmètre temporel.

**Comportement visuel :**
- Filtre actif clairement distingué.
- Contrôles compacts et accessibles.
- Possibilité de revenir à « Tous ».
- Mise à jour de la liste sans rechargement visuel brutal.

Si un filtre par date personnalisée est retenu ultérieurement, il pourra être ajouté dans une feuille inférieure dédiée.

### 4.3. Organisation chronologique

Les trajets sont classés du plus récent au plus ancien.

Des séparateurs temporels peuvent regrouper les éléments :
- Aujourd’hui.
- Hier.
- Cette semaine.
- Plus anciens.

Les libellés doivent être calculés à partir de la date réelle du trajet et de la date locale de l’appareil. Il ne faut pas coder en dur ces catégories.

### 4.4. Carte de trajet dans la liste

Chaque élément présente :

**Ligne principale :**
- Lieu de départ.
- Indicateur directionnel.
- Destination ou point de fin réel.

**Ligne secondaire :**
- Date et heure de départ ou heure de fin, selon la convention retenue.

**Ligne de statistiques :**
- Durée.
- Distance.
- Icône ou chevron signalant l’accès au détail.

**Règles :**
- Les lieux longs peuvent être tronqués proprement.
- Les informations essentielles ne doivent pas disparaître en cas de petite largeur.
- La durée et la distance doivent être affichées avec leurs unités.
- Si une valeur manque, présenter « Non disponible » ou omettre le champ selon la règle retenue.
- Un trajet terminé volontairement doit être distingué si son statut est utile à l’utilisateur.

### 4.5. Recherche

La recherche peut porter sur :
- Le nom ou l’adresse du départ.
- Le nom ou l’adresse de la destination.
- Éventuellement une date, si cette possibilité est explicitement prise en charge.

La recherche doit être compréhensible et ne pas être confondue avec la recherche de destination utilisée pour préparer un nouveau trajet.

Lorsqu'une recherche est active, un bouton d'effacement doit être disponible.

### 4.6. Navigation principale

La barre de navigation principale conserve les cinq onglets définis pour Ambotaka :

- Carte.
- Trajets.
- Incidents.
- Historique.
- Profil.

L’onglet Historique est visuellement actif. La terminologie exacte des onglets devra rester cohérente dans toutes les maquettes.

## 5. Variantes clair et sombre

### 5.1. Thème clair

| Élément | Style proposé |
|---|---|
| Fond général | `#F4F6F9` |
| En-tête | `#FFFFFF` |
| Carte de trajet | `#FFFFFF` |
| Texte principal | `#1B2430` |
| Texte secondaire | `#737F8F` |
| Filtre sélectionné | `#2878F0` |
| Filtre non sélectionné | Gris clair |
| Icônes | Gris bleuté |
| Onglet actif | `#2878F0` |

### 5.2. Thème sombre

| Élément | Style proposé |
|---|---|
| Fond général | `#101923` |
| En-tête | `#182432` |
| Carte de trajet | `#182432` |
| Texte principal | `#F4F7FB` |
| Texte secondaire | `#AAB6C5` |
| Filtre sélectionné | `#5B9BFF` |
| Filtre non sélectionné | Gris bleuté sombre |
| Icônes | Gris clair |
| Onglet actif | `#5B9BFF` |

### 5.3. Règles communes

- Conserver les mêmes informations et la même hiérarchie dans les deux thèmes.
- Distinguer clairement le filtre actif.
- Maintenir un contraste suffisant pour les dates et les statistiques.
- Éviter les bordures trop fortes autour de chaque carte.
- Prévoir des états pressés et sélectionnés accessibles.

## 6. Composants à développer

### 6.1. `TripHistoryScreen`

**Responsabilité :** orchestrer l’écran Historique.

**Données :**
- Liste paginée ou complète des trajets enregistrés.
- État de chargement.
- Critère de recherche.
- Filtre sélectionné.
- État d’erreur.
- État vide.

### 6.2. `HistoryHeader`

**Contenu :**
- Titre.
- Action de recherche.
- Action de filtre si nécessaire.

### 6.3. `TripHistorySearchBar`

**Responsabilité :** saisir et effacer une recherche dans les trajets enregistrés.

**Variantes :**
- Recherche fermée.
- Recherche active.
- Texte saisi.
- Recherche en cours.
- Aucun résultat.

### 6.4. `TripHistoryFilters`

**Responsabilité :** présenter les filtres validés.

**Propriétés indicatives :**
- Options disponibles.
- Filtre sélectionné.
- Action de changement.

### 6.5. `TripHistorySection`

**Responsabilité :** regrouper les trajets par période.

**Exemples de titres :**
- Aujourd’hui.
- Hier.
- Cette semaine.
- Plus anciens.

### 6.6. `TripHistoryCard`

**Responsabilité :** représenter un trajet dans la liste.

**Contenu :**
- Départ.
- Destination ou point de fin.
- Date.
- Durée.
- Distance.
- Statut éventuel.
- Action d’ouverture du détail.

### 6.7. `TripHistoryEmptyState`

**Responsabilité :** afficher un message lorsque l’historique est vide.

**Contenu :**
- Illustration ou icône.
- Titre.
- Explication courte.
- Action vers la carte.

### 6.8. `TripHistoryNoResults`

**Responsabilité :** distinguer l’absence de résultats de recherche d’un historique réellement vide.

**Contenu :**
- Message sans résultat.
- Action pour effacer la recherche ou réinitialiser les filtres.

### 6.9. `TripHistoryLoadingState`

**Responsabilité :** présenter le chargement initial ou le chargement de données supplémentaires.

### 6.10. `TripHistoryErrorState`

**Responsabilité :** présenter une erreur de récupération avec une action de nouvelle tentative.

## 7. Interactions et parcours utilisateur

### 7.1. Ouverture de l’historique

1. L’utilisateur sélectionne l’onglet Historique.
2. L’application récupère les trajets enregistrés.
3. Les trajets sont classés du plus récent au plus ancien.
4. Les éléments sont regroupés par période si cette présentation est retenue.
5. L’utilisateur peut ouvrir un trajet.

### 7.2. Recherche d’un trajet

1. L’utilisateur ouvre la recherche.
2. Il saisit un nom de lieu ou une adresse.
3. La liste est filtrée selon les champs pris en charge.
4. Les résultats sont actualisés.
5. Il peut effacer la recherche pour retrouver la liste complète.

Les résultats d'une recherche asynchrone doivent correspondre à la dernière requête saisie. Une réponse ancienne ne doit pas remplacer les résultats plus récents.

### 7.3. Filtrage par période

1. L’utilisateur sélectionne une période.
2. La liste affiche uniquement les trajets correspondant à cette période.
3. Le filtre actif est visible.
4. L’utilisateur peut revenir à « Tous ».

Le filtrage doit être appliqué de manière cohérente avec les dates enregistrées et le fuseau horaire retenu par l’application.

### 7.4. Ouverture du détail

1. L’utilisateur appuie sur une carte de trajet.
2. L’application transmet l’identifiant du trajet sélectionné.
3. L’écran de détail récupère les informations correspondantes.
4. Si le trajet n’est plus disponible, un état explicatif est affiché.

### 7.5. Actualisation de la liste

Une actualisation peut être déclenchée lorsque l’utilisateur revient sur l’écran ou utilise un geste de rafraîchissement, si cette interaction est retenue.

Le nouveau trajet terminé doit apparaître après confirmation de son enregistrement.

## 8. États UX à prévoir

| État | Présentation | Comportement |
|---|---|---|
| Chargement initial | Squelettes ou indicateur | Récupérer les trajets |
| Historique rempli | Liste chronologique | Autoriser recherche et consultation |
| Historique vide | Message dédié | Orienter vers la carte |
| Recherche active | Barre de recherche et résultats | Filtrer la liste |
| Aucun résultat | Message dédié | Permettre d'effacer la recherche |
| Filtre actif | Filtre sélectionné | Présenter les trajets correspondants |
| Aucun trajet pour la période | État vide contextualisé | Proposer de réinitialiser le filtre |
| Erreur réseau | Message et nouvelle tentative | Préserver les données locales si disponibles |
| Chargement supplémentaire | Indicateur en bas de liste | Ajouter les éléments récupérés |
| Trajet indisponible | Message explicatif | Revenir à l'historique |

### 8.1. Messages proposés

**Historique vide :**

« Aucun trajet enregistré pour le moment. Vos déplacements terminés apparaîtront ici. »

**Aucun résultat :**

« Aucun trajet ne correspond à votre recherche. »

**Aucun trajet pour la période :**

« Aucun trajet enregistré pour cette période. »

**Erreur de chargement :**

« Impossible de charger votre historique. Vérifiez votre connexion et réessayez. »

**Trajet indisponible :**

« Ce trajet n’est plus disponible dans votre historique. »

## 9. Toasts associés à cet écran

| Événement | Message proposé | Type |
|---|---|---|
| Actualisation réussie | Aucun toast nécessaire | — |
| Actualisation échouée | « L’historique n’a pas pu être actualisé. » | Erreur |
| Filtre appliqué | Aucun toast nécessaire | — |
| Recherche effacée | Aucun toast nécessaire | — |
| Trajet supprimé, si cette fonction est validée | « Trajet supprimé. » | Succès |

La suppression n’est pas considérée comme une fonctionnalité acquise de cet écran. Si elle est retenue, elle devra faire l’objet d’une règle de gestion et d’une confirmation adaptées.

## 10. Accessibilité et ergonomie

- Les cartes de trajet doivent être entièrement accessibles au toucher.
- Les lieux doivent être lisibles, même lorsqu’ils sont longs.
- Les dates doivent utiliser un format cohérent.
- Les durées et distances doivent afficher leurs unités.
- Les filtres doivent exposer clairement leur état sélectionné.
- La recherche doit avoir un libellé accessible.
- Les états vides et erreurs doivent proposer une action compréhensible.
- Les informations ne doivent pas dépendre uniquement de la couleur ou des icônes.
- La liste doit rester fluide lorsque le nombre de trajets augmente.
- Prévoir des tailles de texte adaptables.

## 11. Données nécessaires

| Donnée | Utilisation |
|---|---|
| Identifiant du trajet | Ouvrir le détail |
| Date de départ | Classement chronologique |
| Date de fin | Affichage et durée |
| Libellé du départ | Identification du trajet |
| Libellé de destination | Identification du trajet |
| Point de fin réel | Identifier une fin volontaire |
| Durée | Statistique de la carte |
| Distance | Statistique de la carte |
| Statut final | Distinguer arrivée et arrêt volontaire |
| État de disponibilité | Gérer les données absentes ou supprimées |

Les informations affichées doivent correspondre aux données effectivement conservées. Si certaines données de localisation ont été supprimées selon les règles de conservation du projet, l’interface doit gérer cette absence sans tenter de les reconstituer.

La recherche doit être limitée aux champs réellement indexés ou accessibles. Il ne faut pas promettre une recherche par date ou adresse si ces données ne sont pas disponibles.

## 12. Critères d'acceptation

- [ ] L’onglet Historique ouvre la liste des trajets enregistrés.
- [ ] Les trajets sont classés du plus récent au plus ancien.
- [ ] Chaque élément présente les informations essentielles disponibles.
- [ ] Les unités de durée et de distance sont affichées.
- [ ] L’historique vide est distinct d’une erreur de chargement.
- [ ] La recherche ne porte que sur les champs pris en charge.
- [ ] Les résultats correspondent à la dernière requête.
- [ ] Les filtres, s’ils sont retenus, affichent le bon ensemble de trajets.
- [ ] L’ouverture d’un trajet transmet son identifiant.
- [ ] Un trajet indisponible produit un état explicatif.
- [ ] Les données manquantes ne sont pas inventées.
- [ ] Les données supprimées ne sont pas reconstituées artificiellement.
- [ ] La liste reste utilisable avec un grand nombre d’éléments.
- [ ] Les thèmes clair et sombre sont cohérents.
- [ ] Les états de chargement, d’erreur et d’absence de résultat sont conçus.

## 13. Décisions restant à valider

1. **Filtres :** conserver les filtres prédéfinis « Tous », « 7 jours » et « 30 jours », ou utiliser uniquement une liste chronologique.
2. **Recherche :** recherche par départ et destination uniquement, ou prise en charge d'autres champs disponibles.
3. **Regroupement :** conserver les sections « Aujourd’hui », « Hier », « Cette semaine » et « Plus anciens ».
4. **Pagination :** charger tous les trajets ou utiliser une pagination / un chargement progressif.
5. **Suppression :** autoriser la suppression individuelle depuis la liste ou réserver cette action à l’écran de détail.
6. **Actualisation :** actualisation automatique à l’ouverture, geste manuel, ou combinaison des deux.
7. **Conservation :** appliquer les règles de durée de conservation déjà définies dans le projet et expliquer les conséquences sur les anciens trajets.

Les règles de conservation existantes du projet doivent primer sur les propositions d’interface. Toute modification de durée ou de contenu conservé nécessite une décision métier explicite.

## 14. Livrables visuels attendus

| Livrable | Contenu |
|---|---|
| Wireframe liste remplie | Liste chronologique de trajets |
| Wireframe historique vide | Message et accès à la carte |
| Wireframe recherche | Recherche avec résultats et sans résultat |
| Wireframe filtres | État actif et liste filtrée |
| Maquette haute fidélité claire | Liste complète en thème clair |
| Maquette haute fidélité sombre | Liste complète en thème sombre |
| Planche de composants | Carte de trajet, filtres, recherche et sections |
| Variantes | Chargement, erreur, liste vide et aucun résultat |
| Spécification d'interactions | Recherche, filtre, actualisation et ouverture du détail |
| Critères d'acceptation | Vérifications fonctionnelles et visuelles |

**Ordre de production recommandé :**

1. Valider la structure de la liste et les informations visibles sur chaque trajet.
2. Confirmer les champs réellement disponibles dans les données persistées.
3. Valider les filtres et la recherche.
4. Produire la maquette haute fidélité claire.
5. Décliner le thème sombre.
6. Concevoir les états vides, de chargement et d’erreur.
7. Passer à l’écran suivant : Détail d’un trajet historique.


---

# Écran 07 : Détail d’un trajet historique

## 7.1. Objectif de l’écran

Cet écran permet à l’utilisateur de consulter les informations disponibles sur un déplacement déjà effectué. Il est accessible depuis une carte de trajet dans l’écran **Historique des trajets**.

Il doit présenter clairement le parcours enregistré, les informations temporelles et les statistiques disponibles, sans confondre les données réellement collectées avec des estimations ou des informations manquantes.

## 7.2. Structure générale

L’écran est organisé en cinq zones :

1. **En-tête** : bouton retour, titre « Détail du trajet » et menu d’actions.
2. **Carte du parcours** : représentation du trajet enregistré, avec départ et destination.
3. **Résumé** : date, heure de départ, heure d’arrivée et statut du trajet.
4. **Statistiques** : distance et durée, uniquement si elles sont disponibles.
5. **Actions** : supprimer le trajet et, si prévu par le produit, consulter les signalements associés.

La carte doit occuper une place importante sans empêcher la consultation des informations essentielles.

## 7.3. Wireframes basse fidélité

### 7.3.1. Détail complet

```text
┌──────────────────────────────────┐
│ ‹  Détail du trajet           ⋮  │
├──────────────────────────────────┤
│                                  │
│          CARTE DU TRAJET         │
│     ● Départ ──────── ● Arrivée  │
│                                  │
│       [Recentrer] [Agrandir]      │
├──────────────────────────────────┤
│ Aujourd’hui, 08:35               │
│                                  │
│ Départ                           │
│ Adresse ou lieu disponible       │
│                                  │
│ Destination                      │
│ Adresse ou lieu disponible       │
├──────────────────────────────────┤
│ Résumé                           │
│                                  │
│ Distance       Durée             │
│  8,2 km        24 min             │
│                                  │
│ Départ          Arrivée           │
│ 08:35           08:59             │
├──────────────────────────────────┤
│ [Supprimer ce trajet]            │
└──────────────────────────────────┘
```

Les valeurs de cet exemple sont fictives et servent uniquement à illustrer la maquette.

### 7.3.2. Informations partielles

```text
┌──────────────────────────────────┐
│ ‹  Détail du trajet           ⋮  │
├──────────────────────────────────┤
│          CARTE DISPONIBLE        │
├──────────────────────────────────┤
│ Trajet interrompu                │
│                                  │
│ Départ : information disponible  │
│ Destination : non enregistrée    │
├──────────────────────────────────┤
│ Distance : non disponible        │
│ Durée : 12 min                   │
│                                  │
│ Certaines données sont absentes.│
├──────────────────────────────────┤
│ [Supprimer ce trajet]            │
└──────────────────────────────────┘
```

### 7.3.3. Carte indisponible

```text
┌──────────────────────────────────┐
│ ‹  Détail du trajet           ⋮  │
├──────────────────────────────────┤
│                                  │
│       Carte indisponible         │
│                                  │
│  Les informations du trajet      │
│  restent consultables ci-dessous│
├──────────────────────────────────┤
│ Départ                           │
│ Destination                      │
│ Date et horaires                 │
│ Distance et durée disponibles    │
├──────────────────────────────────┤
│ [Supprimer ce trajet]            │
└──────────────────────────────────┘
```

## 7.4. Maquette haute fidélité : direction visuelle

### En-tête

- Fond identique à celui des autres écrans secondaires.
- Bouton retour clairement identifiable.
- Titre court : « Détail du trajet ».
- Menu contextuel réservé aux actions réellement disponibles, notamment la suppression.

### Carte du parcours

- Afficher le tracé réellement enregistré, et non automatiquement l’itinéraire initialement recommandé.
- Utiliser un marqueur distinct pour le départ et un autre pour l’arrivée.
- Conserver les couleurs de circulation du système graphique lorsque des données historiques de trafic existent.
- Prévoir un bouton de recentrage et un contrôle d’agrandissement si la bibliothèque cartographique le permet.
- Si la géométrie du trajet n’est pas disponible, afficher un état explicatif plutôt qu’un tracé inventé.

### Informations du déplacement

- Afficher les lieux de départ et d’arrivée sous forme de deux blocs lisibles.
- Présenter la date et le statut à proximité du titre ou du résumé.
- Utiliser une hiérarchie visuelle claire entre les libellés et les valeurs.
- Ne pas afficher une adresse complète si seule une désignation approximative est connue.

### Statistiques

Les statistiques sont affichées dans des cartes compactes :

- Distance parcourue.
- Durée totale.
- Heure de départ.
- Heure d’arrivée.

Une statistique absente doit être indiquée comme « Non disponible » ou être masquée selon la règle de cohérence retenue pour l'ensemble de l'application. Elle ne doit jamais être remplacée par une valeur supposée.

### Actions

La suppression est une action secondaire, visuellement moins dominante que les informations du trajet. Elle doit toujours être protégée par une confirmation.

## 7.5. Variantes clair et sombre

### Thème clair

- Arrière-plan : `#F4F6F9`.
- Surfaces et cartes : `#FFFFFF`.
- Texte principal : `#1B2430`.
- Texte secondaire : `#737F8F`.
- Bleu principal : `#2878F0`.
- Départ : vert de la palette trafic, avec un marqueur distinct.
- Arrivée : rouge ou couleur dédiée, sans confusion avec un incident.

### Thème sombre

- Arrière-plan : bleu nuit très sombre, cohérent avec la palette générale.
- Surfaces : bleu nuit `#142B45` ou une nuance plus claire adaptée aux cartes.
- Texte principal : blanc cassé.
- Texte secondaire : gris clair suffisamment contrasté.
- Tracé du parcours : bleu lumineux.
- Marqueurs : conserver des formes et des contrastes distinctifs, pas seulement des différences de couleur.

Les deux thèmes doivent conserver la même structure, les mêmes informations et les mêmes interactions.

## 7.6. Composants réutilisables

| Composant | Responsabilité |
|---|---|
| `TripDetailScreen` | Écran conteneur et orchestration des données |
| `TripDetailHeader` | Retour, titre et menu d’actions |
| `TripRouteMap` | Carte et tracé historique |
| `TripMapMarker` | Marqueur de départ ou d’arrivée |
| `TripLocationSummary` | Présentation du départ et de la destination |
| `TripStatusBadge` | Statut du déplacement |
| `TripStatisticsGrid` | Organisation des statistiques |
| `TripStatisticCard` | Affichage d'une statistique |
| `TripTimeSummary` | Horaires de départ et d’arrivée |
| `TripDataUnavailable` | Indication d'une donnée absente |
| `TripMapUnavailable` | État de carte indisponible |
| `DeleteTripDialog` | Confirmation de suppression |
| `TripDetailSkeleton` | Chargement de l’écran |

Les composants doivent recevoir leurs données par propriétés et ne pas recalculer les règles métier du trajet.

## 7.7. Interactions et comportements

### Ouverture du détail

1. L’utilisateur sélectionne une carte dans l’historique.
2. L’application récupère le détail correspondant à l’identifiant du trajet.
3. Un squelette de chargement est affiché si nécessaire.
4. Les données disponibles sont présentées.

### Manipulation de la carte

- Déplacer la carte pour explorer le parcours.
- Zoomer et dézoomer.
- Recentrer la carte sur le parcours complet.
- Sélectionner les marqueurs de départ et d’arrivée pour consulter leurs libellés, si cette interaction est supportée.

### Suppression du trajet

1. L’utilisateur sélectionne « Supprimer ».
2. Une boîte de dialogue demande confirmation.
3. En cas d’annulation, l’écran reste inchangé.
4. En cas de confirmation, l’application demande la suppression.
5. Après confirmation du succès, l’utilisateur revient à l’historique et la carte correspondante disparaît.

La suppression ne doit pas être présentée comme réussie avant la confirmation effective du système.

### Retour à l’historique

Le bouton retour ramène l’utilisateur à la liste historique, en conservant autant que possible sa position de défilement et ses filtres précédents.

## 7.8. États UX à prévoir

| État | Comportement attendu |
|---|---|
| Chargement | Afficher un squelette de carte et de statistiques |
| Détail disponible | Présenter toutes les données enregistrées |
| Données partielles | Afficher les informations disponibles et signaler les absences |
| Carte indisponible | Conserver les informations textuelles consultables |
| Trajet introuvable | Afficher un message explicatif et proposer le retour à l’historique |
| Erreur réseau | Afficher une erreur et une action de réessai si les données ne sont pas en cache |
| Suppression en cours | Désactiver temporairement l’action et indiquer le traitement |
| Suppression réussie | Revenir à l’historique et actualiser la liste |
| Échec de suppression | Conserver le détail et expliquer que la suppression n’a pas abouti |

## 7.9. Messages et notifications

Exemples de messages :

- Chargement : « Chargement du détail du trajet… »
- Données partielles : « Certaines informations de ce trajet ne sont pas disponibles. »
- Carte indisponible : « La carte du parcours ne peut pas être affichée pour le moment. »
- Trajet introuvable : « Ce trajet n’est plus disponible. »
- Suppression réussie : « Le trajet a été supprimé. »
- Échec de suppression : « Impossible de supprimer ce trajet. Réessayez. »

Les erreurs qui nécessitent une action ou qui persistent doivent être affichées dans l’écran, et pas uniquement sous forme de toast.

## 7.10. Accessibilité et ergonomie

- Prévoir des zones tactiles suffisamment grandes.
- Donner un libellé accessible aux contrôles de la carte.
- Ne pas utiliser uniquement la couleur pour distinguer départ et arrivée.
- Garantir un contraste suffisant dans les deux thèmes.
- Respecter les tailles de texte système.
- Rendre les statistiques compréhensibles par les lecteurs d’écran.
- Garder la suppression à distance des actions de navigation courantes.
- Demander une confirmation explicite avant toute suppression.

## 7.11. Données nécessaires

Le détail peut exploiter, selon leur disponibilité :

- Identifiant du trajet.
- Date de création ou date du déplacement.
- Heure de départ et heure d’arrivée.
- Coordonnées ou libellés du départ et de la destination.
- Géométrie du parcours réellement enregistré.
- Distance parcourue.
- Durée du trajet.
- Statut final : terminé, interrompu ou autre statut défini par le domaine.
- Indicateur de disponibilité des données.
- Éventuelles informations historiques de trafic associées.

Les données brutes de géolocalisation ne doivent pas être exposées à l’utilisateur si le produit ne prévoit pas leur consultation. Le détail ne doit pas reconstruire une trace supprimée ou expirée.

## 7.12. Critères d’acceptation

- [ ] L’écran est accessible depuis une entrée de l’historique.
- [ ] Le trajet affiché correspond à l’identifiant sélectionné.
- [ ] Le tracé représente le parcours réellement enregistré.
- [ ] Les lieux, horaires et statistiques correspondent aux données disponibles.
- [ ] Les données manquantes sont signalées sans être inventées.
- [ ] L’écran reste utile lorsque la carte ne peut pas être chargée.
- [ ] Le retour conserve autant que possible le contexte de l’historique.
- [ ] La suppression nécessite une confirmation.
- [ ] La liste historique est actualisée après une suppression réussie.
- [ ] Les thèmes clair et sombre sont cohérents.
- [ ] Les contrôles sont accessibles et utilisables sur petit écran.

## 7.13. Décisions restant à valider

Les points suivants sont des propositions de conception et ne constituent pas encore des décisions métier confirmées :

1. Faut-il afficher un indicateur de qualité ou de complétude des données du trajet ?
2. Les événements et signalements rencontrés pendant le déplacement doivent-ils apparaître sur la carte historique ?
3. Faut-il permettre l’export ou le partage d’un résumé de trajet ?
4. La suppression doit-elle être disponible directement depuis cet écran ou uniquement depuis le menu contextuel ?
5. Quelle politique de conservation s’applique aux détails et à la géométrie historique ?

## 7.14. Livrables visuels attendus

- Wireframe basse fidélité du détail complet.
- Wireframe du trajet avec données partielles.
- Maquette haute fidélité en thème clair.
- Maquette haute fidélité en thème sombre.
- Variante carte indisponible.
- Variante suppression et confirmation.
- États de chargement, erreur et trajet introuvable.
- Spécification des composants et de leurs variantes.


---

# Écran 08 : Liste des incidents routiers

## 8.1. Objectif de l’écran

L’écran **Liste des incidents** permet à l’utilisateur de consulter les signalements routiers disponibles autour de lui ou dans une zone choisie. Il constitue un point d’entrée vers la compréhension des perturbations susceptibles d’affecter un déplacement.

Il doit faciliter trois actions principales :

- repérer rapidement les incidents pertinents ;
- comprendre leur nature, leur gravité et leur fraîcheur ;
- ouvrir un incident pour consulter ses détails et sa localisation.

La liste présente les signalements connus par le système. Elle ne doit pas laisser croire que tous les incidents routiers sont détectés ou vérifiés automatiquement.

## 8.2. Structure générale

L’écran est composé des zones suivantes :

1. **En-tête** : titre « Incidents », accès éventuel à la carte et bouton de filtres.
2. **Zone de recherche ou de localisation** : permet de limiter les incidents à une zone ou de rechercher un lieu, si cette fonction est retenue.
3. **Filtres rapides** : catégories, gravité et période, selon les données réellement disponibles.
4. **Liste des incidents** : cartes classées selon une règle explicite, par exemple la proximité ou la date de mise à jour.
5. **Action de signalement** : accès au formulaire de signalement, puisque la fonctionnalité de signalement est conservée dans le périmètre du projet.
6. **Navigation principale** : barre d’onglets commune à l’application.

La règle de tri doit être cohérente et compréhensible. Si la liste mélange proximité et récence, l’interface doit l’indiquer.

## 8.3. Wireframes basse fidélité

### 8.3.1. Liste avec incidents disponibles

```text
┌──────────────────────────────────┐
│ Incidents                    ⌖   │
├──────────────────────────────────┤
│ [Près de moi              v]     │
│                                  │
│ [Tous] [Accident] [Obstacle]     │
│ [Travaux] [Autre]                │
│                                  │
│ 12 incidents disponibles         │
│                                  │
│ ┌──────────────────────────────┐ │
│ │ ● Accident                   │ │
│ │ Gravité : élevée             │ │
│ │ Route / lieu                  │ │
│ │ Signalé il y a 8 min          │ │
│ │                    Détails > │ │
│ └──────────────────────────────┘ │
│                                  │
│ ┌──────────────────────────────┐ │
│ │ ● Obstacle sur la chaussée   │ │
│ │ Gravité : modérée            │ │
│ │ Route / lieu                  │ │
│ │ Mis à jour il y a 15 min      │ │
│ │                    Détails > │ │
│ └──────────────────────────────┘ │
│                                  │
│                       [+ Signaler]│
├──────────────────────────────────┤
│ Carte Trajets Incidents ...      │
└──────────────────────────────────┘
```

Les catégories, nombres, lieux, gravités et horaires de cet exemple sont fictifs. Ils servent uniquement à illustrer la composition visuelle.

### 8.3.2. Filtres ouverts

```text
┌──────────────────────────────────┐
│ Filtres                       ×  │
├──────────────────────────────────┤
│ Catégorie                        │
│ [Tous] [Accident] [Obstacle]     │
│ [Travaux] [Fermeture] [Autre]    │
│                                  │
│ Gravité                          │
│ [Toutes] [Faible] [Modérée]      │
│ [Élevée]                         │
│                                  │
│ Période                          │
│ [Toutes] [Récentes] [Aujourd’hui]│
│                                  │
│ Zone                             │
│ [Autour de ma position]          │
│                                  │
│ [Réinitialiser] [Appliquer]      │
└──────────────────────────────────┘
```

Les valeurs proposées dans les filtres doivent être alignées sur le référentiel réel des catégories et des niveaux de gravité du backend. Une catégorie non prise en charge ne doit pas être affichée.

### 8.3.3. Aucun incident correspondant

```text
┌──────────────────────────────────┐
│ Incidents                    ⌖   │
├──────────────────────────────────┤
│ [Filtres actifs              ×] │
│                                  │
│             [Icône]              │
│      Aucun incident trouvé       │
│                                  │
│ Modifiez les filtres ou élargissez│
│ la zone de recherche.            │
│                                  │
│ [Effacer les filtres]            │
│                                  │
│                       [+ Signaler]│
├──────────────────────────────────┤
│ Barre de navigation              │
└──────────────────────────────────┘
```

### 8.3.4. Chargement et erreur

```text
┌──────────────────────────────────┐
│ Incidents                    ⌖   │
├──────────────────────────────────┤
│ [Filtres]                        │
│                                  │
│ ┌──────────────────────────────┐ │
│ │ ███████████████████          │ │
│ │ ███████████                  │ │
│ │ █████████████████            │ │
│ └──────────────────────────────┘ │
│                                  │
│       Chargement des incidents…  │
└──────────────────────────────────┘
```

En cas d’échec, remplacer les squelettes par un message explicatif et une action de réessai.

## 8.4. Maquette haute fidélité : direction visuelle

### En-tête

- Reprendre la typographie et les espacements des autres écrans secondaires.
- Afficher le titre « Incidents ».
- Prévoir un accès aux filtres clairement identifiable.
- Si un accès à la carte est proposé, utiliser une icône accompagnée d’un libellé accessible.

### Filtres rapides

- Présenter les filtres sous forme de puces horizontales défilantes si l’espace est limité.
- Distinguer visuellement le filtre sélectionné.
- Afficher le nombre de filtres actifs ou un moyen de les réinitialiser.
- Ne pas multiplier les filtres au point de réduire excessivement la surface consacrée aux incidents.

### Carte d’incident

Chaque carte peut présenter, selon les données disponibles :

- une icône représentant la catégorie ;
- le nom ou le type d’incident ;
- un indicateur textuel de gravité ;
- un libellé de localisation ;
- la date ou l’ancienneté du signalement ;
- la date de dernière mise à jour, si elle diffère ;
- un statut de vérification ou de résolution, uniquement si le système gère effectivement ces états.

L’ordre visuel recommandé est : catégorie et gravité, localisation, fraîcheur du signalement. Les informations secondaires doivent rester discrètes mais lisibles.

### Gravité et catégorie

- La gravité doit être accompagnée d’un libellé textuel.
- La couleur ne doit jamais être le seul moyen de comprendre le niveau.
- Les icônes doivent être cohérentes et reconnaissables.
- Ne pas confondre la couleur d’un incident avec les couleurs des niveaux de circulation de la carte.

### Action de signalement

- Prévoir un bouton d’accès au signalement clairement visible.
- Sur petit écran, utiliser un bouton flottant sans masquer la dernière carte de la liste ni la barre d’onglets.
- Conserver une zone tactile suffisamment grande.

## 8.5. Variantes clair et sombre

### Thème clair

- Arrière-plan : `#F4F6F9`.
- Cartes : `#FFFFFF`.
- Texte principal : `#1B2430`.
- Texte secondaire : `#737F8F`.
- Action principale : `#2878F0`.
- Gravité : utiliser les couleurs sémantiques du système, accompagnées de libellés.

### Thème sombre

- Arrière-plan : bleu nuit très sombre.
- Cartes : `#142B45` ou une nuance de surface adaptée.
- Texte principal : blanc cassé.
- Texte secondaire : gris clair avec contraste suffisant.
- Action principale : bleu lumineux dérivé de `#2878F0`.
- Les couleurs de gravité doivent rester distinctes du fond et ne pas éblouir.

Les deux thèmes doivent conserver les mêmes informations, filtres et interactions.

## 8.6. Composants réutilisables

| Composant | Responsabilité |
|---|---|
| `IncidentsScreen` | Écran conteneur |
| `IncidentsHeader` | Titre et accès aux filtres |
| `IncidentQuickFilters` | Filtres horizontaux |
| `IncidentFilterSheet` | Panneau de filtres détaillés |
| `IncidentFilterChip` | Puce de filtre sélectionnable |
| `IncidentList` | Liste des signalements |
| `IncidentCard` | Présentation synthétique d’un incident |
| `IncidentCategoryIcon` | Icône de catégorie |
| `IncidentSeverityBadge` | Gravité avec libellé |
| `IncidentFreshnessLabel` | Ancienneté ou dernière mise à jour |
| `IncidentListSkeleton` | État de chargement |
| `IncidentEmptyState` | Liste vide ou aucun résultat |
| `IncidentErrorState` | Erreur et action de réessai |
| `ReportIncidentButton` | Accès au signalement |

Les composants affichent les valeurs fournies par le domaine et ne doivent pas déduire eux-mêmes la gravité ou le statut d’un incident.

## 8.7. Interactions et comportements

### Ouverture de l’écran

1. L’utilisateur sélectionne l’onglet « Incidents ».
2. L’application récupère les incidents correspondant à la zone et aux paramètres par défaut.
3. Un indicateur de chargement apparaît pendant la récupération.
4. La liste est affichée avec une indication de sa règle de tri si cela n’est pas évident.

### Application des filtres

1. L’utilisateur sélectionne une ou plusieurs puces rapides ou ouvre le panneau détaillé.
2. Il choisit les catégories, niveaux de gravité ou périodes disponibles.
3. Il applique les filtres.
4. La liste est actualisée.
5. L’interface conserve les filtres actifs jusqu’à leur réinitialisation ou selon la règle de navigation retenue.

Les filtres combinés doivent appliquer une logique cohérente. Par exemple, les catégories et niveaux sélectionnés réduisent simultanément les résultats, sauf règle métier différente explicitement définie.

### Ouverture d’un incident

1. L’utilisateur sélectionne une carte.
2. L’application ouvre l’écran de détail de cet incident.
3. L’identifiant sélectionné est utilisé pour charger le bon signalement.
4. Le retour ramène à la liste en conservant autant que possible les filtres et la position de défilement.

### Actualisation

- Permettre une actualisation manuelle par geste de glissement vers le bas.
- Afficher la date ou l’heure de dernière actualisation si elle est disponible.
- Ne pas présenter une liste ancienne comme étant en temps réel.
- Si la connexion échoue, conserver les données en cache avec un indicateur de fraîcheur, si un cache existe.

### Accès au signalement

Le bouton « Signaler » ouvre le parcours de création d’un signalement. La liste ne doit pas créer directement un incident sans passer par les étapes de saisie et de confirmation prévues.

## 8.8. États UX à prévoir

| État | Comportement attendu |
|---|---|
| Chargement initial | Afficher des cartes squelettes |
| Liste disponible | Afficher les incidents récupérés |
| Aucun incident | Expliquer qu’aucun signalement n’est disponible dans la zone |
| Aucun résultat filtré | Proposer de modifier ou d’effacer les filtres |
| Erreur réseau | Afficher une explication et un bouton de réessai |
| Mode hors ligne | Afficher les données en cache avec leur ancienneté, si disponibles |
| Position indisponible | Proposer une zone par défaut ou une sélection manuelle |
| Actualisation en cours | Conserver la liste et signaler l’actualisation |
| Données anciennes | Indiquer clairement la dernière mise à jour connue |
| Incident supprimé ou inaccessible | Gérer l’ouverture sans bloquer la liste |

Un écran vide ne doit pas être utilisé pour masquer une erreur réseau ou une absence de permission de localisation.

## 8.9. Messages et notifications

Exemples de messages :

- Chargement : « Chargement des incidents… »
- Aucun incident : « Aucun incident signalé dans cette zone. »
- Aucun résultat : « Aucun incident ne correspond à ces filtres. »
- Position indisponible : « Votre position n’est pas disponible. Choisissez une zone pour continuer. »
- Hors ligne : « Connexion indisponible. Les données affichées peuvent être anciennes. »
- Actualisation réussie : « La liste des incidents a été actualisée. »
- Erreur : « Impossible de charger les incidents. Réessayez. »

Les messages persistants, comme l’absence de connexion ou l’ancienneté des données, doivent être affichés dans l’écran plutôt que seulement sous forme de toast.

## 8.10. Accessibilité et ergonomie

- Donner un nom accessible aux icônes de catégorie et aux boutons.
- Accompagner les niveaux de gravité d’un texte.
- Assurer un contraste suffisant dans les deux thèmes.
- Prévoir des zones tactiles adaptées aux petits écrans.
- Permettre le défilement vertical sans conflit avec les puces horizontales.
- Éviter les animations excessives lors de l’actualisation.
- Ne pas afficher uniquement une heure relative sans date lorsque cela peut prêter à confusion.
- Respecter les préférences de taille de texte du système.

## 8.11. Données nécessaires

Selon le modèle de données et les informations effectivement disponibles, l’écran peut exploiter :

- identifiant du signalement ;
- catégorie ou type d’incident ;
- description courte ;
- niveau de gravité ;
- coordonnées et libellé de localisation ;
- date de création du signalement ;
- date de dernière mise à jour ;
- statut de traitement ou de vérification, si défini ;
- source du signalement, si cette information est exposée ;
- indicateur de disponibilité ou de fraîcheur des données.

Les données ne doivent pas être présentées comme vérifiées si aucun mécanisme de vérification n’existe. Un signalement utilisateur et un incident confirmé doivent rester distinguables si le domaine définit ces deux états.

## 8.12. Critères d’acceptation

- [ ] L’écran est accessible depuis l’onglet « Incidents ».
- [ ] La liste affiche les incidents disponibles pour la zone sélectionnée.
- [ ] Chaque carte présente les informations essentielles disponibles.
- [ ] La catégorie et la gravité sont compréhensibles sans dépendre uniquement de la couleur.
- [ ] Les filtres correspondent aux valeurs prises en charge par le système.
- [ ] Les filtres combinés produisent des résultats cohérents.
- [ ] L’ouverture d’une carte affiche le bon incident.
- [ ] Le retour conserve autant que possible les filtres et la position de liste.
- [ ] L’actualisation indique son état et ne prétend pas fournir du temps réel si ce n’est pas garanti.
- [ ] Les données en cache sont identifiées comme potentiellement anciennes.
- [ ] Les états vide, erreur, hors ligne et position indisponible sont distincts.
- [ ] L’accès au signalement est visible et fonctionnel.
- [ ] Les thèmes clair et sombre sont cohérents et accessibles.

## 8.13. Décisions restant à valider

Les éléments suivants restent des propositions de conception tant qu’ils ne sont pas confirmés :

1. Le tri par défaut doit-il privilégier la proximité, la récence ou la gravité ?
2. La zone par défaut doit-elle être un rayon autour de la position actuelle ou une zone cartographique ?
3. Quelles catégories et quels niveaux de gravité exacts doivent être proposés dans les filtres ?
4. Le statut de vérification d’un signalement doit-il être visible dans la liste ?
5. Quelle durée de conservation et quelle règle de fraîcheur s’appliquent aux signalements affichés ?
6. Faut-il proposer une vue carte depuis cet écran ou réserver la visualisation cartographique à l’écran principal ?

## 8.14. Livrables visuels attendus

- Wireframe de la liste avec plusieurs incidents.
- Wireframe du panneau de filtres.
- Wireframe de la liste vide et sans résultat.
- Maquette haute fidélité en thème clair.
- Maquette haute fidélité en thème sombre.
- Variantes des cartes selon catégorie et gravité.
- États de chargement, erreur, hors ligne et données anciennes.
- Spécification du bouton de signalement et de ses états.
- Spécification des composants réutilisables et de leurs variantes.


---

# Écran 09 : Détail d’un incident

## 9.1. Objectif de l’écran

L’écran **Détail d’un incident** présente les informations disponibles sur un signalement routier sélectionné depuis la liste des incidents ou depuis une carte.

Il doit aider l’utilisateur à répondre rapidement aux questions suivantes :

- Quel événement a été signalé ?
- Où se trouve-t-il ?
- Quelle est sa gravité déclarée ou évaluée par le système ?
- Quand a-t-il été signalé et quand les informations ont-elles été actualisées ?
- Le signalement est-il confirmé, en attente ou dans un autre état défini par le domaine ?
- Quelles précautions ou conséquences sur la circulation sont effectivement connues ?

L’interface ne doit pas transformer une déclaration en fait confirmé. Les notions de signalé, vérifié, résolu ou expiré doivent correspondre à des états réellement gérés par le système.

## 9.2. Structure générale

L’écran est organisé en six zones :

1. **En-tête** : retour, titre et menu contextuel si des actions sont autorisées.
2. **Résumé de l’incident** : catégorie, description courte et gravité.
3. **Carte de localisation** : position de l’incident et contexte routier.
4. **Informations temporelles** : date du signalement et dernière mise à jour.
5. **État et informations complémentaires** : statut de vérification ou de traitement, uniquement si disponible.
6. **Actions** : accès éventuel à la navigation ou au signalement d’une information complémentaire, selon les fonctionnalités réellement prévues.

Les informations prioritaires doivent apparaître avant les détails secondaires. Sur petit écran, la carte et le résumé ne doivent pas se concurrencer visuellement.

## 9.3. Wireframes basse fidélité

### 9.3.1. Incident avec informations complètes

```text
┌──────────────────────────────────┐
│ ‹  Détail de l’incident       ⋮  │
├──────────────────────────────────┤
│ [Icône] Accident                 │
│ Gravité : élevée                 │
│ Statut : signalement reçu        │
│                                  │
│ Description                      │
│ Accident signalé sur cette voie. │
├──────────────────────────────────┤
│                                  │
│          CARTE DE ZONE           │
│                 ● Incident       │
│                                  │
│          [Recentrer]             │
├──────────────────────────────────┤
│ Localisation                     │
│ Avenue / quartier                │
│                                  │
│ Signalé : aujourd’hui, 08:35     │
│ Mis à jour : aujourd’hui, 08:42  │
├──────────────────────────────────┤
│ [Voir sur la carte]              │
└──────────────────────────────────┘
```

Les textes, horaires, catégorie et gravité ci-dessus sont fictifs et servent uniquement à illustrer la maquette.

### 9.3.2. Signalement avec informations limitées

```text
┌──────────────────────────────────┐
│ ‹  Détail de l’incident          │
├──────────────────────────────────┤
│ [Icône] Obstacle                 │
│ Gravité : non renseignée         │
│                                  │
│ Description non disponible      │
├──────────────────────────────────┤
│          CARTE DISPONIBLE        │
│              ●                   │
├──────────────────────────────────┤
│ Localisation approximative       │
│ Signalé à une date disponible    │
│                                  │
│ Certaines informations ne sont   │
│ pas disponibles.                 │
└──────────────────────────────────┘
```

### 9.3.3. Incident indisponible ou expiré

```text
┌──────────────────────────────────┐
│ ‹  Détail de l’incident          │
├──────────────────────────────────┤
│                                  │
│       Incident indisponible      │
│                                  │
│ Ce signalement n’est plus        │
│ accessible ou a expiré.          │
│                                  │
│ [Retour à la liste]              │
└──────────────────────────────────┘
```

### 9.3.4. Carte ou connexion indisponible

```text
┌──────────────────────────────────┐
│ ‹  Détail de l’incident          │
├──────────────────────────────────┤
│ [Catégorie] [Gravité disponible] │
│ Description disponible           │
├──────────────────────────────────┤
│                                  │
│       Carte temporairement       │
│          indisponible            │
│                                  │
├──────────────────────────────────┤
│ Localisation textuelle            │
│ Date et statut disponibles        │
│                                  │
│ [Réessayer la carte]              │
└──────────────────────────────────┘
```

## 9.4. Maquette haute fidélité : direction visuelle

### En-tête et résumé

- Reprendre l'en-tête des écrans secondaires.
- Afficher la catégorie avec une icône cohérente.
- Placer la gravité à proximité du titre, avec un libellé textuel.
- Afficher le statut dans un badge distinct de la gravité.
- Présenter la description dans un bloc lisible, avec retour à la ligne et hauteur adaptée.

La gravité décrit l’importance de l’incident selon la règle métier. Le statut décrit son état dans le processus de signalement. Ces deux informations ne doivent pas être confondues.

### Carte de localisation

- Centrer la carte sur les coordonnées de l’incident lorsque celles-ci sont disponibles.
- Utiliser un marqueur spécifique et accessible.
- Afficher un contexte routier suffisant pour comprendre la position.
- Proposer un contrôle de recentrage.
- Si les coordonnées sont approximatives, le signaler dans l’interface.
- Si aucune position exploitable n’existe, afficher un état de carte indisponible plutôt qu’un emplacement inventé.

La carte ne doit pas représenter une fermeture de route, un périmètre bloqué ou une zone de danger si ces géométries ne sont pas fournies par les données métier.

### Localisation et temporalité

- Présenter le nom de la route, du quartier ou du lieu selon la précision réellement disponible.
- Afficher la date et l’heure du signalement.
- Afficher séparément la dernière mise à jour si elle existe.
- Éviter de présenter l’ancienneté du signalement comme une preuve de résolution ou de persistance.

### Actions

- L’action principale éventuelle peut permettre de consulter l’emplacement dans la carte principale.
- Une action de navigation vers la zone ne doit être affichée que si elle est prise en charge par le produit et si elle ne laisse pas croire que l’incident constitue une destination sûre.
- Les actions de confirmation ou de correction d’un signalement ne doivent être proposées que si les règles métier et les permissions les autorisent.

## 9.5. Variantes clair et sombre

### Thème clair

- Arrière-plan : `#F4F6F9`.
- Surfaces : `#FFFFFF`.
- Texte principal : `#1B2430`.
- Texte secondaire : `#737F8F`.
- Action principale : `#2878F0`.
- Gravité : couleurs sémantiques de la palette, accompagnées d’un texte.
- Statut : badge neutre ou sémantique selon le statut réel.

### Thème sombre

- Arrière-plan : bleu nuit très sombre.
- Surfaces : `#142B45` ou nuance adaptée.
- Texte principal : blanc cassé.
- Texte secondaire : gris clair contrasté.
- Action principale : bleu lumineux.
- Marqueur et badge : contraste suffisant sur la carte et les surfaces sombres.

Les deux thèmes conservent les mêmes informations, les mêmes états et les mêmes actions.

## 9.6. Composants réutilisables

| Composant | Responsabilité |
|---|---|
| `IncidentDetailScreen` | Conteneur de l’écran et chargement du détail |
| `IncidentDetailHeader` | Retour et menu contextuel |
| `IncidentSummaryHeader` | Catégorie, titre et gravité |
| `IncidentCategoryIcon` | Icône de catégorie |
| `IncidentSeverityBadge` | Niveau de gravité textuel |
| `IncidentStatusBadge` | État du signalement |
| `IncidentDescription` | Description disponible |
| `IncidentLocationMap` | Carte centrée sur l’incident |
| `IncidentMapMarker` | Marqueur de localisation |
| `IncidentLocationSummary` | Adresse ou libellé de lieu |
| `IncidentTimestampList` | Dates de signalement et de mise à jour |
| `IncidentUnavailableState` | Incident introuvable ou expiré |
| `IncidentMapErrorState` | Carte indisponible |
| `IncidentDetailSkeleton` | État de chargement |

Les composants ne doivent pas déduire la gravité, la vérification ou la résolution à partir de la description ou de l’ancienneté du signalement.

## 9.7. Interactions et comportements

### Ouverture du détail

1. L’utilisateur sélectionne un incident dans la liste ou sur une carte.
2. L’application transmet l’identifiant du signalement.
3. Le détail correspondant est chargé.
4. Un squelette est affiché pendant le chargement.
5. Les données disponibles sont présentées, même si certaines informations sont absentes.

### Exploration de la carte

- Déplacer la carte et zoomer.
- Recentrer sur l’incident.
- Consulter le libellé de localisation du marqueur si cette interaction est supportée.
- Ouvrir la carte principale sur la même zone si cette action est disponible.

### Retour à la liste

- Le bouton retour ramène à la liste des incidents.
- Les filtres et la position de défilement sont conservés autant que possible.
- Si l’incident n’est plus disponible, un message explicatif est présenté sans bloquer le retour.

### Actions complémentaires

Les actions de confirmation, de commentaire ou de signalement complémentaire ne sont pas présumées. Elles nécessitent une règle métier, des permissions et des endpoints correspondants avant d’être intégrées à l’interface.

## 9.8. États UX à prévoir

| État | Comportement attendu |
|---|---|
| Chargement | Afficher un squelette du résumé et de la carte |
| Détail complet | Afficher toutes les informations disponibles |
| Données partielles | Afficher les données existantes et identifier les absences |
| Position approximative | Signaler explicitement le caractère approximatif |
| Carte indisponible | Conserver le résumé et les informations textuelles |
| Incident introuvable | Afficher un message et un retour vers la liste |
| Incident expiré | Afficher le statut d’indisponibilité si le backend le distingue |
| Erreur réseau | Proposer une nouvelle tentative |
| Mode hors ligne | Présenter le cache avec son ancienneté, si disponible |
| Données anciennes | Afficher la date de dernière mise à jour connue |

Il faut distinguer un incident expiré, un incident supprimé, un incident introuvable et une erreur réseau lorsque le système permet de les identifier.

## 9.9. Messages et notifications

Exemples de messages :

- Chargement : « Chargement du détail de l’incident… »
- Données partielles : « Certaines informations ne sont pas disponibles. »
- Position approximative : « La localisation affichée est approximative. »
- Carte indisponible : « La carte ne peut pas être chargée pour le moment. »
- Incident introuvable : « Ce signalement n’est plus accessible. »
- Erreur réseau : « Impossible de récupérer les informations. Réessayez. »
- Données anciennes : « Dernière mise à jour : [date et heure disponibles]. »

Les messages entre crochets sont des éléments dynamiques issus des données et non du texte littéral à afficher.

## 9.10. Accessibilité et ergonomie

- Accompagner les couleurs de gravité et de statut de libellés textuels.
- Fournir des descriptions accessibles aux marqueurs et contrôles cartographiques.
- Garantir un contraste suffisant dans les thèmes clair et sombre.
- Prévoir des zones tactiles adaptées.
- Respecter les tailles de texte système.
- Rendre la description lisible sans imposer de défilement horizontal.
- Ne pas surcharger l’écran d’actions secondaires.
- Distinguer visuellement les données confirmées, déclarées et approximatives si ces notions existent dans le modèle métier.

## 9.11. Données nécessaires

Selon le modèle de domaine et les informations effectivement exposées :

- identifiant de l’incident ;
- catégorie ;
- titre ou description ;
- niveau de gravité ;
- statut du signalement ;
- coordonnées de localisation ;
- précision de la localisation, si disponible ;
- libellé d’adresse ou de lieu ;
- date et heure de création ;
- date et heure de dernière mise à jour ;
- source du signalement, si exposée ;
- indicateur de fraîcheur ou de disponibilité.

L’interface doit respecter le niveau de précision fourni. Elle ne doit pas afficher de nom d’utilisateur, de donnée personnelle ou de détail de localisation privée qui ne serait pas nécessaire à la compréhension de l’incident.

## 9.12. Critères d’acceptation

- [ ] L’écran est accessible depuis une carte d’incident.
- [ ] L’identifiant transmis correspond au détail affiché.
- [ ] La catégorie, la gravité et le statut sont présentés séparément.
- [ ] La description n’est affichée que si elle est disponible.
- [ ] La carte utilise les coordonnées réellement fournies.
- [ ] Une localisation approximative est clairement signalée.
- [ ] Les dates de création et de mise à jour ne sont pas confondues.
- [ ] Une carte indisponible n’empêche pas la consultation du texte.
- [ ] Les erreurs réseau sont distinguées des incidents introuvables lorsque possible.
- [ ] Le retour conserve le contexte de la liste.
- [ ] Aucune action non prise en charge par le backend n’est présentée comme fonctionnelle.
- [ ] Les thèmes clair et sombre sont cohérents et accessibles.

## 9.13. Décisions restant à valider

Les propositions suivantes nécessitent une validation fonctionnelle :

1. Le détail doit-il afficher la source du signalement, par exemple un signalement utilisateur ou une source système ?
2. Le système prévoit-il des statuts explicites de vérification et de résolution ?
3. L’utilisateur pourra-t-il confirmer qu’un incident est toujours présent ou qu’il a disparu ?
4. Faut-il afficher les signalements voisins sur la même carte ?
5. L’action « Voir sur la carte » doit-elle ouvrir l’écran principal centré sur l’incident ?
6. Quelle précision de localisation peut être affichée selon les données reçues ?

## 9.14. Livrables visuels attendus

- Wireframe du détail complet.
- Wireframe avec données partielles.
- Wireframe incident introuvable ou expiré.
- Maquette haute fidélité en thème clair.
- Maquette haute fidélité en thème sombre.
- Variante de carte avec position approximative.
- Variante de carte indisponible.
- États de chargement, erreur réseau et données anciennes.
- Spécification des composants, badges et interactions.


---

# Écran 10 : Signaler un incident

## 10.1. Objectif de l’écran

L’écran **Signaler un incident** permet à l’utilisateur de transmettre un signalement routier à Ambotaka. Le formulaire doit être rapide à comprendre et à remplir, particulièrement sur mobile, tout en recueillant les informations nécessaires à la localisation et à la qualification de l’événement.

Le parcours doit permettre de :

- sélectionner une catégorie d’incident ;
- préciser la nature de l’événement avec une description facultative ou requise selon les règles métier ;
- indiquer la localisation sur une carte ou utiliser la position actuelle ;
- renseigner la gravité si cette donnée fait partie du modèle métier ;
- vérifier les informations avant l’envoi ;
- recevoir un retour clair sur le résultat de l’envoi.

Le formulaire ne doit pas promettre l’anonymat, la validation immédiate ou la publication instantanée si ces garanties ne sont pas prévues par le système.

## 10.2. Structure générale

L’écran peut être organisé en quatre sections :

1. **En-tête** : retour et titre « Signaler un incident ».
2. **Nature de l’incident** : catégorie et description.
3. **Localisation** : position actuelle, sélection sur carte et précision connue.
4. **Vérification et envoi** : récapitulatif court, consentement éventuel si nécessaire, puis bouton d’envoi.

Sur un écran de petite taille, les sections peuvent être présentées dans une seule colonne avec un défilement vertical. Le bouton d’envoi reste accessible en bas sans masquer les champs.

## 10.3. Wireframes basse fidélité

### 10.3.1. Formulaire initial

```text
┌──────────────────────────────────┐
│ ‹  Signaler un incident          │
├──────────────────────────────────┤
│ Nature de l’incident              │
│                                  │
│ Catégorie *                       │
│ [Sélectionner une catégorie   v] │
│                                  │
│ Description                      │
│ ┌──────────────────────────────┐ │
│ │ Décrivez ce que vous avez    │ │
│ │ observé…                     │ │
│ └──────────────────────────────┘ │
│                                  │
│ Gravité (si demandée)             │
│ [Faible] [Modérée] [Élevée]      │
├──────────────────────────────────┤
│ Localisation *                    │
│                                  │
│ [Utiliser ma position]            │
│                                  │
│          CARTE DE SÉLECTION       │
│                ●                 │
│                                  │
│ [Choisir un emplacement]         │
│ Position : à confirmer           │
├──────────────────────────────────┤
│ [Vérifier et envoyer]             │
└──────────────────────────────────┘
```

### 10.3.2. Catégorie sélectionnée et position confirmée

```text
┌──────────────────────────────────┐
│ ‹  Signaler un incident          │
├──────────────────────────────────┤
│ Nature de l’incident              │
│ [Obstacle sur la chaussée     v] │
│                                  │
│ Description                      │
│ [Arbre tombé sur la voie…      ] │
│                                  │
│ Localisation                     │
│ Avenue / quartier                │
│ Position confirmée               │
│                                  │
│       [CARTE AVEC MARQUEUR]       │
│                                  │
│ [Modifier la position]            │
├──────────────────────────────────┤
│ [Vérifier et envoyer]             │
└──────────────────────────────────┘
```

Les catégories, descriptions et localisations sont des exemples fictifs destinés à illustrer la maquette.

### 10.3.3. Vérification avant envoi

```text
┌──────────────────────────────────┐
│ ‹  Vérifier le signalement       │
├──────────────────────────────────┤
│ Catégorie                         │
│ Obstacle sur la chaussée          │
│                       [Modifier]  │
│                                  │
│ Description                      │
│ Arbre tombé sur la voie           │
│                       [Modifier]  │
│                                  │
│ Localisation                     │
│ Avenue / quartier                │
│       [APERÇU DE LA CARTE]        │
│                       [Modifier]  │
│                                  │
│ Vérifiez les informations avant  │
│ de transmettre le signalement.   │
├──────────────────────────────────┤
│ [Envoyer le signalement]          │
└──────────────────────────────────┘
```

### 10.3.4. Envoi réussi

```text
┌──────────────────────────────────┐
│                                  │
│              [✓]                 │
│                                  │
│    Signalement envoyé             │
│                                  │
│ Votre signalement a été transmis.│
│ Son traitement dépend du système.│
│                                  │
│ [Voir le signalement]             │
│ [Retour aux incidents]            │
└──────────────────────────────────┘
```

L’état de succès ne doit être affiché qu’après confirmation effective du serveur.

## 10.4. Maquette haute fidélité : direction visuelle

### En-tête

- Reprendre le style des écrans secondaires.
- Afficher le titre « Signaler un incident ».
- Prévoir un retour avec protection contre la perte accidentelle de données saisies.
- Si l’utilisateur quitte un formulaire modifié, proposer une confirmation avant d’abandonner les informations.

### Sélection de catégorie

- Utiliser une liste de choix ou une grille de cartes compactes.
- Associer une icône et un libellé à chaque catégorie.
- Afficher uniquement les catégories supportées par le référentiel métier.
- Distinguer clairement l’option sélectionnée.
- Éviter les catégories trop proches ou ambiguës.

Les exemples possibles (accident, obstacle, travaux, route fermée, inondation ou autre) doivent être alignés sur le modèle métier définitif. Ils ne constituent pas un référentiel validé.

### Description

- Utiliser un champ multiligne.
- Présenter un texte indicatif concret et neutre.
- Afficher les limites de caractères si le backend en impose.
- Indiquer les champs obligatoires.
- Ne pas demander de données personnelles inutiles.
- Prévoir un compteur de caractères seulement si une limite existe.

### Localisation

La localisation est une information essentielle du signalement.

Deux modes peuvent être proposés :

- **Utiliser ma position** : récupérer la position courante après autorisation.
- **Choisir sur la carte** : permettre à l’utilisateur de déplacer un marqueur ou de sélectionner un point.

Après sélection, afficher un libellé de localisation et un indicateur de précision lorsque cette information est disponible.

Si la position est imprécise, l’utilisateur doit pouvoir la corriger manuellement. L’interface ne doit jamais déplacer silencieusement le marqueur vers un point supposé.

### Gravité

La gravité ne doit être demandée que si le modèle métier prévoit une saisie par l’utilisateur. Si elle est calculée ou attribuée par le système, le formulaire ne doit pas permettre de la modifier.

Si elle est demandée :

- utiliser des choix explicites ;
- accompagner chaque niveau d’un libellé ;
- ne pas s’appuyer uniquement sur la couleur ;
- expliquer brièvement les niveaux si leur signification n’est pas évidente.

### Vérification avant envoi

Le récapitulatif doit permettre de vérifier la catégorie, la description et la localisation. Chaque section modifiable peut proposer une action « Modifier ».

Le bouton d’envoi doit avoir un libellé explicite : « Envoyer le signalement ». Il doit être désactivé lorsque les champs obligatoires sont invalides.

## 10.5. Variantes clair et sombre

### Thème clair

- Arrière-plan : `#F4F6F9`.
- Champs et cartes : `#FFFFFF`.
- Texte principal : `#1B2430`.
- Texte secondaire : `#737F8F`.
- Bordures : gris clair de la palette.
- Action principale : `#2878F0`.
- Erreurs : rouge sémantique avec texte explicatif.

### Thème sombre

- Arrière-plan : bleu nuit très sombre.
- Champs et cartes : `#142B45` ou nuance adaptée.
- Texte principal : blanc cassé.
- Texte secondaire : gris clair contrasté.
- Bordures : nuances de bleu gris.
- Action principale : bleu lumineux.
- Erreurs : rouge suffisamment contrasté et accompagné d’un texte.

Les champs, états de sélection, erreurs de validation et cartes doivent être conçus dans les deux thèmes.

## 10.6. Composants réutilisables

| Composant | Responsabilité |
|---|---|
| `ReportIncidentScreen` | Conteneur du parcours de signalement |
| `ReportIncidentHeader` | Titre et retour |
| `IncidentCategorySelector` | Sélection de la catégorie |
| `IncidentCategoryOption` | Option avec icône et libellé |
| `IncidentDescriptionField` | Description multiligne |
| `IncidentSeveritySelector` | Gravité, si saisie utilisateur prévue |
| `IncidentLocationPicker` | Choix de localisation |
| `CurrentLocationButton` | Récupération de la position actuelle |
| `IncidentLocationMap` | Carte de sélection du point |
| `LocationAccuracyLabel` | Indication de précision |
| `ReportReviewScreen` | Vérification du récapitulatif |
| `ReportFieldSummary` | Présentation d’un champ et action de modification |
| `ReportSubmitButton` | Envoi et état de traitement |
| `ReportSuccessScreen` | Confirmation après succès |
| `ReportFormError` | Erreur de validation ou d’envoi |
| `DiscardReportDialog` | Confirmation de sortie avec modifications |
| `ReportFormSkeleton` | Chargement éventuel des référentiels |

## 10.7. Interactions et comportements

### Démarrage du signalement

1. L’utilisateur ouvre le formulaire depuis la liste ou le détail d’un incident.
2. L’application affiche les champs et les catégories disponibles.
3. Les données de formulaire restent locales tant que l’utilisateur n’a pas envoyé le signalement.
4. L’utilisateur sélectionne une catégorie et renseigne les autres informations.

### Sélection de la localisation

1. L’utilisateur choisit « Utiliser ma position » ou sélectionne un point sur la carte.
2. Si la position actuelle est demandée, l’application vérifie l’autorisation nécessaire.
3. Elle récupère les coordonnées et leur précision si disponibles.
4. L’utilisateur peut déplacer le marqueur pour corriger la position.
5. La localisation retenue est présentée avant l’envoi.

Si l’autorisation est refusée, le formulaire reste utilisable avec la sélection manuelle sur carte lorsque celle-ci est disponible.

### Validation du formulaire

- Vérifier les champs obligatoires.
- Vérifier le format et les limites de longueur définies par le backend.
- Vérifier que la localisation est exploitable selon les règles métier.
- Afficher les erreurs au niveau du champ concerné.
- Conserver les valeurs saisies après une erreur de validation.

### Vérification et envoi

1. L’utilisateur ouvre le récapitulatif.
2. Il vérifie les informations.
3. Il peut revenir modifier un champ.
4. Il confirme l’envoi.
5. Le bouton passe à l’état de chargement et empêche les envois multiples.
6. En cas de succès serveur, afficher la confirmation et l’identifiant du signalement si celui-ci est fourni.
7. En cas d’échec, conserver les informations saisies et proposer une nouvelle tentative.

### Abandon du formulaire

Si l’utilisateur tente de quitter un formulaire modifié, afficher une boîte de dialogue :

- « Continuer la saisie »
- « Abandonner le signalement »

Ne pas afficher cette confirmation si aucun champ n’a été modifié.

## 10.8. États UX à prévoir

| État | Comportement attendu |
|---|---|
| Formulaire initial | Champs vides et catégories disponibles |
| Référentiel en chargement | Indicateur de chargement des catégories |
| Catégories indisponibles | Message explicatif et action de réessai |
| Validation invalide | Erreurs affichées près des champs |
| Permission GPS demandée | Explication claire de l’utilisation de la position |
| Permission GPS refusée | Proposer la sélection manuelle si possible |
| GPS indisponible | Permettre la localisation manuelle |
| Position imprécise | Afficher la précision et permettre correction |
| Carte indisponible | Afficher les autres moyens de localisation disponibles |
| Récapitulatif | Présenter les informations avant transmission |
| Envoi en cours | Désactiver les envois répétés |
| Envoi réussi | Afficher la confirmation serveur |
| Envoi échoué | Conserver le formulaire et permettre une nouvelle tentative |
| Sortie avec modifications | Demander confirmation d’abandon |

## 10.9. Messages et notifications

Exemples de messages :

- Catégorie requise : « Sélectionnez une catégorie d’incident. »
- Localisation requise : « Indiquez l’emplacement de l’incident. »
- Position imprécise : « La position semble imprécise. Vous pouvez déplacer le marqueur. »
- Permission refusée : « L’accès à votre position est refusé. Choisissez un emplacement sur la carte. »
- Envoi : « Envoi du signalement… »
- Succès : « Votre signalement a été transmis. »
- Échec : « Le signalement n’a pas pu être envoyé. Vos informations sont conservées. »
- Abandon : « Vos modifications ne seront pas envoyées. »

Le message de succès ne doit pas affirmer que l’incident est vérifié, traité ou résolu.

## 10.10. Accessibilité et ergonomie

- Associer un libellé accessible à chaque champ.
- Identifier clairement les champs obligatoires.
- Ne pas indiquer une erreur uniquement par une bordure rouge.
- Permettre la navigation au clavier et avec les lecteurs d’écran.
- Respecter les tailles de texte système.
- Prévoir des zones tactiles adaptées.
- Éviter un formulaire trop long en regroupant les champs par sujet.
- Maintenir le bouton principal accessible sans masquer les champs.
- Ne pas demander à l’utilisateur de manipuler longuement la carte pendant un déplacement.
- Prévoir une confirmation avant l’abandon des données saisies.

## 10.11. Données nécessaires

Les données envoyées dépendent du contrat API et du modèle de domaine. Le formulaire peut exploiter :

- catégorie de l’incident ;
- description ;
- niveau de gravité, si sa saisie est autorisée ;
- latitude et longitude ;
- précision de la position, si disponible ;
- libellé de localisation, si fourni ou résolu ;
- date de création générée par le système ;
- identifiant de l’utilisateur ou de la session selon le mécanisme d’authentification ;
- métadonnées techniques strictement nécessaires au traitement.

Les coordonnées doivent être envoyées dans le format attendu par l’API. L’interface ne doit pas inventer une date, une précision ou une identité de source.

Aucune photo ou pièce jointe n’est ajoutée à ce formulaire dans cette proposition. Cette capacité nécessiterait une décision fonctionnelle et une prise en charge explicite par le backend.

## 10.12. Critères d’acceptation

- [ ] Le formulaire est accessible depuis les points d’entrée prévus.
- [ ] Les catégories affichées proviennent du référentiel supporté.
- [ ] Les champs obligatoires sont clairement identifiés.
- [ ] Les erreurs de validation sont affichées près des champs concernés.
- [ ] Les valeurs saisies sont conservées après une erreur.
- [ ] La localisation peut être obtenue par GPS lorsque l’autorisation existe.
- [ ] Une sélection manuelle est possible si la position GPS est indisponible, sous réserve de disponibilité de la carte.
- [ ] Une position imprécise est signalée et peut être corrigée.
- [ ] Le récapitulatif correspond aux données qui seront envoyées.
- [ ] L’envoi multiple involontaire est empêché.
- [ ] Le succès est affiché uniquement après confirmation du serveur.
- [ ] Un échec ne fait pas perdre les informations saisies.
- [ ] La sortie avec modifications demande confirmation.
- [ ] Le formulaire fonctionne dans les thèmes clair et sombre.
- [ ] Les contrôles et messages sont accessibles.

## 10.13. Décisions restant à valider

Les éléments suivants doivent être confirmés avant la maquette finale et le développement :

1. Quelles catégories exactes sont proposées dans le référentiel d’incidents ?
2. La gravité est-elle saisie par l’utilisateur ou déterminée par le système ?
3. La description est-elle obligatoire ou facultative ?
4. La sélection manuelle sur carte est-elle obligatoire comme solution de remplacement au GPS ?
5. Les photos ou pièces jointes doivent-elles être prises en charge ?
6. Un utilisateur peut-il signaler un incident sans être connecté ?
7. Le signalement est-il publié immédiatement, mis en attente ou soumis à une validation ?
8. Le système doit-il permettre de reprendre un formulaire non envoyé après fermeture de l’application ?

## 10.14. Livrables visuels attendus

- Wireframe du formulaire initial.
- Wireframe avec catégorie et localisation renseignées.
- Wireframe de sélection de position sur carte.
- Maquette du récapitulatif avant envoi.
- Maquette haute fidélité en thème clair.
- Maquette haute fidélité en thème sombre.
- État de validation avec erreurs.
- États GPS refusé, GPS imprécis et carte indisponible.
- États d’envoi en cours, succès et échec.
- Dialogue de confirmation d’abandon.
- Spécification des composants et de leurs variantes.



---

# Écran 11 : Profil utilisateur

## 11.1. Objectif de l’écran

L’écran Profil constitue le point d’entrée vers les informations du compte et les principales fonctions de gestion personnelle d’Ambotaka. Il permet à l’utilisateur de consulter son identité, d’accéder aux préférences de l’application, aux paramètres, à la confidentialité et à l’aide, ainsi que de gérer sa session.

Cet écran ne doit pas devenir un tableau de bord secondaire. Il sert avant tout de menu organisé, avec des intitulés explicites et des accès rapides.

## 11.2. Structure générale

L’écran est organisé en quatre zones :

1. **En-tête** : titre « Profil » et éventuelle action secondaire.
2. **Carte d’identité** : avatar ou initiales, nom d’affichage et information de contact disponible.
3. **Rubriques de navigation** : compte, préférences, confidentialité et assistance.
4. **Gestion de session** : action de déconnexion, visuellement séparée des autres options.

Les informations personnelles affichées dépendent des données réellement fournies par le service de compte. Une donnée absente ne doit pas être remplacée par une valeur fictive.

## 11.3. Wireframes basse fidélité

### A. Profil avec session active

```text
┌──────────────────────────────────┐
│  Profil                          │
├──────────────────────────────────┤
│                                  │
│       ( Avatar / Initiales )     │
│       Nom d'affichage            │
│       Adresse e-mail             │
│       [ Modifier le profil ]     │
│                                  │
├──────────────────────────────────┤
│  COMPTE                          │
│  › Informations personnelles    │
│                                  │
│  PRÉFÉRENCES                     │
│  › Paramètres de l'application  │
│  › Notifications                 │
│                                  │
│  CONFIDENTIALITÉ                 │
│  › Confidentialité et données   │
│                                  │
│  AIDE                            │
│  › Aide et assistance            │
│  › À propos d'Ambotaka           │
│                                  │
├──────────────────────────────────┤
│  [ Se déconnecter ]              │
├──────────────────────────────────┤
│ Carte  Trajets Incidents ...     │
└──────────────────────────────────┘
```

### B. Profil incomplet

```text
┌──────────────────────────────────┐
│  Profil                          │
├──────────────────────────────────┤
│       ( Initiales )              │
│       Profil utilisateur         │
│       Certaines informations     │
│       ne sont pas renseignées.   │
│       [ Compléter le profil ]    │
├──────────────────────────────────┤
│  COMPTE                          │
│  › Informations personnelles    │
│  ...                             │
│                                  │
│  [ Se déconnecter ]              │
└──────────────────────────────────┘
```

Le texte « Profil utilisateur » est un libellé de secours de maquette. En production, le contenu doit suivre les règles de nommage définies par le service de compte.

### C. Chargement ou erreur

```text
┌──────────────────────────────────┐
│  Profil                          │
├──────────────────────────────────┤
│  [ Skeleton identité ]           │
│  [ Skeleton menu ]               │
│  [ Skeleton menu ]               │
│                                  │
│  ou                              │
│                                  │
│  Impossible de charger le profil │
│  Vérifiez votre connexion.       │
│  [ Réessayer ]                   │
└──────────────────────────────────┘
```

## 11.4. Direction artistique haute fidélité

### Carte d’identité

- Utiliser une carte sobre, avec une hiérarchie visuelle claire.
- Afficher une photo de profil uniquement si elle existe et si cette fonctionnalité est prise en charge.
- À défaut, afficher les initiales dans un cercle utilisant la couleur primaire.
- Placer le nom d’affichage en premier niveau et les coordonnées disponibles en second niveau.
- Ajouter une action « Modifier le profil » si la modification est autorisée.
- Ne pas afficher de données sensibles ou techniques inutiles sur cet écran.

### Rubriques

Chaque rubrique est présentée sous forme de groupe de lignes de navigation :

- Icône simple et cohérente avec la fonction.
- Libellé court et explicite.
- Chevron indiquant l’ouverture d’un autre écran.
- Séparateurs discrets entre les éléments.
- Zone tactile suffisamment grande pour une utilisation sur téléphone.

Les rubriques doivent être regroupées par thème plutôt que présentées comme une longue liste uniforme.

### Déconnexion

La déconnexion est placée en bas de l’écran, à distance des actions de navigation ordinaires. Elle utilise un style secondaire ou une couleur d’alerte modérée. Elle ne doit pas être confondue avec la suppression du compte.

## 11.5. Variantes clair et sombre

| Élément | Thème clair | Thème sombre |
|---|---|---|
| Fond principal | `#F4F6F9` | `#101820` |
| Carte d’identité | `#FFFFFF` | `#1B2836` |
| Texte principal | `#1B2430` | `#F3F6FA` |
| Texte secondaire | `#737F8F` | `#AAB6C4` |
| Icônes | `#526173` | `#B7C4D3` |
| Action principale | `#2878F0` | `#5B9BFF` |
| Séparateurs | `#E3E8EF` | `#2C3A49` |
| Déconnexion | Rouge lisible et modéré | Rouge adapté au fond sombre |

Les couleurs de statut et les contrastes doivent rester cohérents avec le système de design global d’Ambotaka.

## 11.6. Composants React Native réutilisables

| Composant | Responsabilité |
|---|---|
| `ProfileScreen` | Écran principal du profil |
| `ProfileHeader` | Titre et actions de l’en-tête |
| `ProfileSummaryCard` | Carte récapitulative du compte |
| `ProfileAvatar` | Photo ou initiales |
| `ProfileIdentity` | Nom et coordonnées disponibles |
| `ProfileMenuSection` | Groupe thématique de navigation |
| `ProfileMenuItem` | Ligne de menu interactive |
| `ProfileMenuIcon` | Icône associée à une rubrique |
| `ProfileSkeleton` | État de chargement |
| `ProfileErrorState` | Erreur de récupération du profil |
| `LogoutButton` | Action de déconnexion |
| `LogoutConfirmationDialog` | Confirmation de déconnexion |

Les composants de menu doivent accepter un libellé, une icône, un état désactivé éventuel et une fonction de navigation. Les styles doivent être pilotés par les tokens du thème, et non définis séparément dans chaque composant.

## 11.7. Interactions et parcours utilisateur

### Consulter le profil

1. L’utilisateur ouvre l’onglet Profil.
2. L’application récupère les informations du compte.
3. Un squelette de chargement est affiché pendant la récupération.
4. La carte d’identité et les rubriques sont affichées lorsque les données sont disponibles.

### Accéder aux informations personnelles

1. L’utilisateur sélectionne « Informations personnelles » ou « Modifier le profil ».
2. L’application ouvre l’écran dédié.
3. Les champs modifiables sont déterminés par les règles du service de compte.

### Accéder aux autres rubriques

- « Paramètres de l’application » ouvre l’écran des préférences générales.
- « Notifications » ouvre la gestion des notifications.
- « Confidentialité et données » ouvre les options de confidentialité.
- « Aide et assistance » ouvre la rubrique d’assistance.
- « À propos d’Ambotaka » ouvre les informations relatives à l’application.

Ces destinations sont des points d’entrée vers des écrans distincts. Elles ne doivent pas être implémentées comme des panneaux improvisés dans l’écran Profil.

### Se déconnecter

1. L’utilisateur appuie sur « Se déconnecter ».
2. Une boîte de dialogue demande confirmation.
3. En cas d’annulation, l’écran reste inchangé.
4. En cas de confirmation, l’application invalide la session selon le mécanisme d’authentification retenu.
5. L’utilisateur est redirigé vers l’écran d’authentification ou d’accueil invité, selon le parcours retenu.

La déconnexion ne doit pas déclencher la suppression du compte, ni supprimer silencieusement l’historique local des trajets.

## 11.8. États UX à prévoir

| État | Comportement attendu |
|---|---|
| Profil chargé | Identité et rubriques affichées |
| Profil incomplet | Données disponibles affichées et champs manquants signalés sobrement |
| Chargement | Squelettes de la carte et des rubriques |
| Erreur réseau | Message explicite et action « Réessayer » |
| Données locales disponibles | Afficher uniquement les informations mises en cache, avec une indication si leur fraîcheur est importante |
| Session expirée | Demander une nouvelle authentification et éviter les actions nécessitant une session valide |
| Déconnexion en cours | Désactiver l’action et afficher un indicateur de progression |
| Déconnexion réussie | Redirection vers le parcours non authentifié |
| Échec de déconnexion | Message d’erreur et possibilité de réessayer |

## 11.9. Messages et notifications

Exemples de messages :

- Chargement : aucun message intrusif, utiliser des squelettes.
- Erreur de chargement : « Impossible de charger votre profil. Vérifiez votre connexion puis réessayez. »
- Session expirée : « Votre session a expiré. Connectez-vous à nouveau pour continuer. »
- Confirmation : « Voulez-vous vraiment vous déconnecter ? »
- Déconnexion en cours : « Déconnexion… »
- Erreur de déconnexion : « La déconnexion n’a pas abouti. Réessayez. »

Une confirmation de déconnexion doit proposer deux actions explicites : « Annuler » et « Se déconnecter ».

## 11.10. Accessibilité et ergonomie

- Chaque ligne de menu doit être entièrement interactive, et pas uniquement son icône.
- Les éléments interactifs doivent disposer d’une zone tactile confortable.
- Les icônes doivent être accompagnées de libellés compréhensibles.
- Les lecteurs d’écran doivent annoncer le rôle et le nom des actions.
- Les états désactivés doivent être perceptibles autrement que par la couleur seule.
- La navigation doit respecter les conventions Android et iOS.
- La déconnexion doit être suffisamment éloignée des actions fréquemment utilisées pour limiter les activations accidentelles.
- L’écran doit rester utilisable avec une taille de police système augmentée.

## 11.11. Données nécessaires

Les données suivantes peuvent être nécessaires selon le modèle de compte retenu :

| Donnée | Utilisation |
|---|---|
| Identifiant du compte | Référence interne du compte |
| Nom d’affichage | Carte d’identité |
| Adresse e-mail ou autre contact | Identification et contact, si disponible |
| URL de l’avatar | Photo de profil, si prise en charge |
| État du profil | Déterminer si certaines informations sont manquantes |
| État de la session | Déterminer si l’utilisateur est authentifié |
| Permissions disponibles | Déterminer les actions accessibles |

L’écran ne doit pas dépendre de données de trafic ou de géolocalisation pour afficher les informations du compte.

## 11.12. Critères d’acceptation

- [ ] L’utilisateur authentifié peut ouvrir l’écran Profil.
- [ ] Les informations affichées correspondent aux données du compte.
- [ ] Une initiale ou un avatar de secours est affiché si aucune photo n’est disponible.
- [ ] Les rubriques conduisent vers les écrans correspondants.
- [ ] Les états de chargement et d’erreur sont prévus.
- [ ] Une session expirée est traitée explicitement.
- [ ] La déconnexion nécessite une confirmation.
- [ ] Une déconnexion ne supprime pas le compte.
- [ ] La déconnexion ne supprime pas silencieusement l’historique local.
- [ ] Les thèmes clair et sombre sont cohérents.
- [ ] Les actions sont accessibles au lecteur d’écran.

## 11.13. Décisions restant à valider

Les éléments suivants restent des propositions de conception et ne sont pas considérés comme des décisions fonctionnelles déjà validées :

1. Quelles informations personnelles l’utilisateur pourra-t-il modifier ?
2. L’avatar sera-t-il personnalisable ou limité aux initiales ?
3. La déconnexion devra-t-elle toujours afficher une confirmation ?
4. L’application proposera-t-elle un mode invité ?
5. Quelles données locales resteront disponibles après la déconnexion ?
6. Les rubriques « Aide » et « À propos » seront-elles accessibles dès la première version ?

## 11.14. Livrables visuels attendus

- Maquette haute fidélité du profil en thème clair.
- Maquette haute fidélité du profil en thème sombre.
- Variante avec profil incomplet.
- Variante de chargement.
- Variante d’erreur.
- Dialogue de confirmation de déconnexion.
- Spécification des états interactifs des lignes de menu.
