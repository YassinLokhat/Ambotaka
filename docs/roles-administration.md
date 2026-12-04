# Rôles d’administration — décision D6

La décision D6 fixe quatre profils. Les permissions sont **relues en base à chaque requête** : un
changement de rôle s’applique au jeton déjà émis.

| Rôle | Créé par défaut | Usage | Audit | Gestion des rôles |
|---|---|---|---|---|
| `SUPER_ADMIN` | oui, protégé | Tous les droits. | **Seul rôle autorisé à lire l’audit.** | Oui |
| `ADMIN` | oui | Administration quotidienne : comptes, configuration, modération, supervision, trafic, confidentialité, incidents techniques, simulation. | Non | Lecture seule |
| `OPERATEUR` | oui | Exploitation : supervision, modération, trafic, confidentialité, incidents techniques, configuration en lecture, simulation. | Non | Non |
| `AUDITEUR` | **non** | Rôle opt-in de lecture seule (métriques, incidents techniques). | Non | Non |

## Créer un rôle opt-in

`AUDITEUR` n’est pas seedé. Un `SUPER_ADMIN` peut le créer explicitement, puis l’assigner à un
compte :

    POST /api/v1/admin/roles
    Authorization: Bearer <jeton SUPER_ADMIN>
    Content-Type: application/json

    {"name":"AUDITEUR","description":"Lecture seule","permissions":["admin.metrics.read","admin.tech.read"]}

Puis :

    PATCH /api/v1/admin/users/<id>
    {"roles":["AUDITEUR"]}

La permission `admin.audit.read` est refusée à tout rôle autre que `SUPER_ADMIN`, y compris lors
de la création ou de la modification d’un rôle.

## Protections des comptes

- Un `ADMIN` ne peut ni créer, ni modifier, ni désactiver un compte `SUPER_ADMIN`, ni s’attribuer
  ce rôle.
- Il ne peut pas lire le journal d’audit.
- Le dernier `SUPER_ADMIN` actif ne peut pas être désactivé ou retiré.
- La création d’un compte et les changements de rôles sont journalisés dans `audit_logs`, table
  append-only.

## Vérifications effectuées le 2026-12-01

Sur la base locale, avec un compte `ADMIN` de test :

- lecture de l’audit refusée (403) ;
- désactivation d’un `SUPER_ADMIN` refusée (403 `SUPER_ADMIN_RESERVED`) ;
- création d’un `SUPER_ADMIN` refusée (403 `SUPER_ADMIN_RESERVED`) ;
- création d’un rôle portant `admin.audit.read` refusée (422 `AUDIT_RESERVED`) ;
- attribution du rôle `AUDITEUR` refusée tant qu’il n’a pas été créé (422 `UNKNOWN_ROLE`) ;
- lecture de l’audit autorisée pour le `SUPER_ADMIN` (200).

Les comptes et le rôle de test ont été supprimés après vérification.
