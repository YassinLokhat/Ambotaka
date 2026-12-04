# Retours utilisateurs (RM-65 à RM-67)

Ce lot ajoute un formulaire de retour **volontaire** dans l’application Android, une API dédiée et un écran de traitement dans la console d’administration. Il ne remplace pas les signalements routiers : un retour décrit un problème rencontré **dans l’application** et ne modifie ni les itinéraires, ni les observations GPS, ni les statistiques de trafic.

## Application Android (RM-65)

- Écran accessible depuis l’accueil par le lien « Un problème avec l’application ? » (route Expo `/feedback`).
- Catégories proposées : `GPS_IMPRECIS`, `ITINERAIRE_INCORRECT`, `NAVIGATION`, `AUTRE`. La catégorie est facultative ; le serveur applique `AUTRE` par défaut.
- Description obligatoire, de 5 à 2 000 caractères dans l’interface. Le serveur applique la limite configurée (`feedback.maxDescriptionLength`) et refuse le surplus.
- Envoi uniquement après appui sur « Envoyer mon retour » : aucune donnée n’est transmise à la saisie.
- Aucun journal technique, aucune position GPS, aucune donnée personnelle n’est jointe. L’écran le rappelle explicitement.
- En cas d’absence de réseau ou d’échec serveur, un message explique l’échec et le texte reste affiché pour réessayer (RM-65.6 / RM-66.5).
- Le formulaire est distinct du bouton « Signaler » de la carte, réservé aux incidents routiers (RM-09 / EF-17).

## API publique (RM-66)

`POST /api/v1/feedback`

En-tête requis : `X-Installation-Id` (UUID aléatoire déjà utilisé par l’application, jamais un compte). Il sert uniquement au quota et n’est pas enregistré avec le retour.

```json
{
  "category": "NAVIGATION",
  "description": "Le guidage a annoncé un virage trop tard."
}
```

Réponse `201` :

```json
{
  "feedback": {
    "id": "…",
    "category": "NAVIGATION",
    "status": "NOUVEAU",
    "createdAt": "2026-12-04T09:00:00.000Z"
  }
}
```

- Aucun compte utilisateur n’est exigé (RM-66.3).
- La validation refuse les champs inconnus, notamment toute coordonnée ou adresse électronique ajoutée par erreur (RM-66.4/66.6).
- Quotas anti-abus, sur une fenêtre glissante : 5 retours par installation et 100 par adresse IP, par heure par défaut (RM-66.7). Le quota par IP est volontairement large pour ne pas bloquer les abonnés derrière un NAT opérateur ; derrière un reverse proxy, régler `TRUST_PROXY` pour voir l’adresse cliente. Les dépassements renvoient `429 FEEDBACK_RATE_LIMITED`.
- Les empreintes utilisées pour le quota sont des SHA-256 non réversibles, stockées dans `feedback_rate_events` et purgées après 2 jours. Elles ne sont pas liées au retour.
- Les retours sont conservés 365 jours par défaut (`feedback.retentionDays`), puis supprimés par une purge automatique toutes les 6 heures (RM-66.8). La valeur est modifiable dans la configuration de l’administration.

## Console d’administration (RM-67)

- Nouvel écran « Retours utilisateurs » (`/retours`), visible avec la permission `admin.feedback.read`.
- Liste triée du plus récent au plus ancien, compteurs par statut, filtres par catégorie et par statut.
- Vue détaillée : catégorie, description complète, date de création, dernière modification et auteur du dernier changement.
- Statuts : `NOUVEAU`, `EN_COURS`, `RESOLU`, `REJETE`.
- La modification nécessite `admin.feedback.write`. Chaque changement est enregistré dans `audit_logs` avec l’action `FEEDBACK_STATUS_UPDATED`, l’administrateur, l’ancien statut et le nouveau (RM-67.7 / RM-71).
- `SUPER_ADMIN` et `ADMIN` disposent des deux permissions. `OPERATEUR` n’y a pas accès (RM-70).
- L’interface ne permet pas de modifier les itinéraires, les observations GPS ou les statistiques de trafic.

Endpoints :

- `GET /api/v1/admin/feedback?category=&status=&limit=` (`admin.feedback.read`)
- `PATCH /api/v1/admin/feedback/:id` avec `{ "status": "EN_COURS" }` (`admin.feedback.write`)

## Vérification locale

```bash
cd backend
DATABASE_URL='postgres://roadpulse@localhost:55432/roadpulse_test' npm test -- feedback.e2e.spec.ts

cd ../mobile-android
npm test
npm run typecheck

cd ../admin-web
npm run build
```

Les tests d’intégration nécessitent PostgreSQL/PostGIS et la migration `011_user_feedback.sql`. Ils sont ignorés sans `DATABASE_URL`.

## Limites connues

- Les retours ne sont pas horodatés par le serveur en heure locale ; l’affichage de la console utilise le fuseau du navigateur.
- Aucune pièce jointe, capture d’écran ou journal technique n’est accepté (choix de conformité).
- L’anti-abus repose sur des quotas et non sur un CAPTCHA ; il pourra être renforcé après le pilote.
- Aucun courriel ni notification n’est envoyé lors d’un nouveau retour : le suivi se fait dans la console.
