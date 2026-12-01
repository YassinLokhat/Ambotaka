

# **RM-01 : Unicité de la session active**

Un appareil ne peut avoir qu'une seule session de navigation active à la fois. Si le conducteur souhaite suivre un autre itinéraire, il doit d'abord terminer ou annuler la session en cours.

Le cycle de vie d'une session est donc :

`EN_COURS` → `TERMINEE`

ou

`EN_COURS` → `ANNULEE`

Une session terminée ou annulée ne peut pas être réactivée. Pour reprendre la navigation, une nouvelle session doit être créée.

## 2. Conséquence sur le modèle UML

L'entité `SessionNavigation` conserve ses attributs :

| Attribut | Type UML |
|---|---|
| `id` | `UUID` |
| `dateDebut` | `DateTime` |
| `dateFin` | `DateTime [0..1]` |
| `statut` | `StatutSession` |
| `distanceParcourueMetres` | `Real` |

L'unicité de la session active est une **règle métier**, pas nécessairement un attribut supplémentaire.

Il faudra également tenir compte de cette règle lors de l'implémentation, notamment si l'application est mise en arrière-plan ou si le processus Android est interrompu.

## 3. Bilan des décisions validées

Nous avons maintenant établi les règles suivantes :

1. La navigation est accessible sans compte.
2. La collecte GPS destinée aux statistiques de trafic nécessite le consentement de l'utilisateur.
3. L'utilisateur peut naviguer sans contribuer aux statistiques de trafic.
4. Une recherche peut produire plusieurs itinéraires candidats.
5. Une session de navigation utilise l'itinéraire choisi.
6. Un appareil ne peut avoir qu'une seule session de navigation active à la fois.
7. Les observations GPS peuvent être rattachées à un segment routier après leur traitement.
8. Les signalements restent dans le modèle, même s'ils ne sont pas prioritaires pour le MVP.



# RM-02 : changement d'itinéraire

Lorsqu'un conducteur sélectionne un nouvel itinéraire pendant une navigation active :

1. L'application présente une demande de confirmation.
2. Si le conducteur refuse, la session actuelle continue sans modification.
3. S'il confirme, l'application termine la session actuelle et crée une nouvelle session associée au nouvel itinéraire.
4. La nouvelle session passe au statut `EN_COURS`.

**Exemple :** un conducteur suit un itinéraire vers Analakely. L'application lui propose une alternative passant par un autre axe, estimée plus rapide. Le conducteur peut consulter cette proposition, puis confirmer ou refuser le changement.

## 2. Conséquences sur le modèle UML

Aucune nouvelle entité n'est nécessaire pour représenter cette règle.

Nous conservons les associations suivantes :

```plantuml
Conducteur "1" -- "0..*" SessionNavigation : effectue
SessionNavigation "0..*" --> "1" Itineraire : utilise
ConseilItineraire "0..*" --> "1" Itineraire : propose
```

La confirmation est un comportement de l'application. Elle ne nécessite pas forcément un attribut dans le modèle de domaine, puisque nous n'avons pas décidé de conserver l'historique des confirmations.

### Point de vigilance

Le système doit terminer ou annuler correctement l'ancienne session avant de démarrer la nouvelle. Il doit aussi éviter que les deux sessions soient simultanément actives sur le même appareil.

# RM-03 : validité d'un conseil

Un `ConseilItineraire` est créé lorsqu'une alternative pertinente est détectée.

Il reste valable tant que :
- le conducteur ne l'a pas accepté ou ignoré ;
- l'itinéraire alternatif demeure pertinent ;
- la session de navigation concernée reste active.

Si l'alternative devient obsolète, le conseil expire automatiquement.

**Exemple :** le système estime qu'un autre itinéraire permet de gagner 8 minutes. Le conducteur ne répond pas immédiatement. Si cet itinéraire devient ensuite plus lent que l'itinéraire actuel, le conseil expire et ne doit plus être présenté comme une recommandation valable.

## 2. Conséquences sur le modèle UML

Nous conservons les attributs de `ConseilItineraire` :

| Attribut | Type UML | Rôle |
|---|---|---|
| `id` | `UUID` | Identifiant du conseil |
| `dateCreation` | `DateTime` | Moment où le conseil a été créé |
| `gainTempsEstimeSecondes` | `Integer` | Gain de temps estimé |
| `statut` | `StatutConseil` | État du conseil |

Nous pouvons préciser l'énumération :

```plantuml
enum StatutConseil {
  EN_ATTENTE
  ACCEPTE
  IGNORE
  EXPIRE
}
```

L'expiration n'exige pas obligatoirement un nouvel attribut. Toutefois, si nous voulons conserver la date exacte de l'expiration pour l'audit ou l'analyse, nous pourrons ajouter `dateExpiration : DateTime [0..1]`.

### Règle complémentaire

Un conseil ne doit pas rester actif après la fin de la session de navigation à laquelle il est associé. Les conseils encore en attente deviennent alors obsolètes.

## 3. Bilan de nos règles métier

Nous avons maintenant défini plusieurs comportements importants :

| Référence | Règle métier |
|---|---|
| RM-01 | Une seule session de navigation active par appareil. |
| RM-02 | Une confirmation est nécessaire pour remplacer l'itinéraire en cours. |
| RM-03 | Un conseil reste valable jusqu'à son traitement ou son expiration. |
| RM-04 | La navigation anonyme est autorisée. |
| RM-05 | La contribution aux statistiques de trafic nécessite un consentement. |
| RM-06 | Les observations GPS doivent être traitées avant leur association définitive à un segment routier. |



# RM-08 : combiner les sources d'estimation

Le système sélectionne la source d'estimation en fonction des données disponibles.

| Priorité | Source | Condition d'utilisation |
|---|---|---|
| 1 | Statistiques de trafic récentes | Les observations sont suffisamment nombreuses, récentes et fiables. |
| 2 | Profil historique | Les statistiques récentes sont insuffisantes, mais l'historique est exploitable. |
| 3 | Durée de référence du moteur d'itinéraires | Les deux sources précédentes sont insuffisantes. |
| 4 | Estimation indisponible | Aucune source ne permet de produire un résultat exploitable. |

**Attention :** cette priorité est une règle de départ. Le système pourra éventuellement combiner plusieurs sources, mais nous ne devons pas supposer qu'elles sont toujours disponibles ni qu'elles ont toutes la même précision.

## 2. Conséquence sur le modèle de domaine

Nous conservons les 11 entités actuelles. Il n'est pas nécessaire d'en ajouter une nouvelle pour représenter cette stratégie.

Cependant, je recommande d'enrichir `Itineraire` avec un attribut indiquant la provenance de son estimation.

### Attribut proposé

| Attribut | Type UML | Description |
|---|---|---|
| `sourceEstimation` | `SourceEstimation` | Source utilisée pour estimer la durée du trajet. |

L'énumération correspondante serait :

```plantuml
enum SourceEstimation {
  TRAFIC_RECENT
  PROFIL_HISTORIQUE
  DUREE_REFERENCE
  INDISPONIBLE
}
```

Cela permettra notamment à l'application de distinguer une estimation fondée sur des observations récentes d'une simple durée de référence.

## 3. Règle métier RM-08

> Le système doit pouvoir estimer la durée d'un itinéraire à partir des données de trafic récentes, des profils historiques ou de la durée de référence du moteur d'itinéraires. La source utilisée doit être identifiable et l'incertitude doit être prise en compte.

Pour le MVP, nous conserverons également ces principes :
- Une estimation ne doit pas être présentée comme fiable si les données sont insuffisantes.
- Une durée de référence ne doit pas être présentée comme du trafic observé en temps réel.
- Le système doit rester utilisable même si aucune donnée de trafic récente n'est disponible.

---


# RM-09 : utilisation des signalements

Dans le MVP :

1. Un conducteur peut signaler un accident, des travaux ou une route bloquée.
2. Le signalement est enregistré avec sa position, sa date et son type.
3. Le système peut vérifier le signalement avant de le considérer comme valide.
4. Les signalements pertinents et valides peuvent être affichés sur la carte.
5. Le moteur de calcul des itinéraires ne modifie pas directement ses estimations sur la seule base de ces signalements.

**Exemple :** un conducteur signale une route bloquée à Analakely. Le signalement peut être affiché sur la carte après validation, mais le système ne détourne pas automatiquement les autres conducteurs sur cette seule base.

## 2. Conséquences sur notre modèle de domaine

Nous conservons l'entité `Signalement` avec les attributs déjà définis :

| Attribut | Type UML |
|---|---|
| `id` | `UUID` |
| `type` | `TypeSignalement` |
| `dateCreation` | `DateTime` |
| `dateExpiration` | `DateTime [0..1]` |
| `statut` | `StatutSignalement` |
| `latitude` | `Real` |
| `longitude` | `Real` |

Les types de signalement restent :

```plantuml
enum TypeSignalement {
  ACCIDENT
  TRAVAUX
  ROUTE_BLOQUEE
  AUTRE
}
```

Et les statuts :

```plantuml
enum StatutSignalement {
  EN_ATTENTE
  VALIDE
  REJETE
  EXPIRE
}
```

Nous conservons également les associations avec `Conducteur` et `SegmentRoutier`. Un signalement peut être anonyme et ne pas encore être associé à un segment routier précis.

## 3. Bilan des décisions prises

Nous avons défini les règles métier suivantes :

| Référence | Règle |
|---|---|
| RM-01 | Une seule session de navigation active à la fois sur un appareil. |
| RM-02 | Une confirmation est requise avant de remplacer l'itinéraire en cours. |
| RM-03 | Un conseil reste valable jusqu'à son traitement ou son expiration. |
| RM-04 | La navigation anonyme est autorisée. |
| RM-05 | La contribution aux statistiques de trafic nécessite le consentement de l'utilisateur. |
| RM-06 | Les observations GPS sont rattachées aux segments après leur traitement. |
| RM-07 | La qualité et la quantité des données déterminent la fiabilité des estimations. |
| RM-08 | Les estimations peuvent utiliser le trafic récent, l'historique ou une durée de référence. |
| RM-09 | Les signalements n'influencent pas directement le calcul des itinéraires dans le MVP. |


# Règle métier RM-10

> Une session de navigation peut référencer la recherche d'itinéraire ayant conduit au choix de son itinéraire, sans que cette association soit obligatoire.

Cette association permet notamment de :
- retracer la recherche ayant conduit au démarrage d'une navigation ;
- comprendre quels itinéraires candidats ont été proposés ;
- analyser ultérieurement les choix d'itinéraires, si cette analyse est prévue et respecte les règles de confidentialité.

**Attention :** cette association ne signifie pas que chaque recherche doit démarrer une navigation. Une recherche peut rester sans suite.

## 3. Association avec `Itineraire`

Nous conservons également :

```plantuml
RechercheItineraire "1" -- "0..*" Itineraire : propose
SessionNavigation "0..*" --> "1" Itineraire : utilise
```

La première association représente les itinéraires candidats calculés pour une recherche. La seconde indique l'itinéraire effectivement utilisé par une session.

Ces associations sont complémentaires : **un itinéraire proposé n'est pas nécessairement sélectionné**.

---

# Règle métier RM-11
L'application autorise la navigation sans compte. L'entité Conducteur représente le contexte anonyme d'utilisation, sans exiger d'informations personnelles permettant d'identifier l'utilisateur.

Nous conservons donc les décisions précédentes :
- la navigation reste possible sans consentement à la collecte statistique ;
- les observations ne contribuent aux statistiques que si les conditions de collecte sont respectées ;
- les signalements peuvent être anonymes ;
- aucune identité personnelle obligatoire n'est ajoutée au modèle.



# Règle métier RM-12 : conservation des observations GPS

Le traitement des observations GPS suivra le cycle suivant :

1. **Collecte** : l'application recueille une observation GPS si les conditions de consentement sont respectées.
2. **Validation** : le système vérifie la précision, l'horodatage et la cohérence de l'observation.
3. **Association** : il tente de rattacher l'observation à un segment routier.
4. **Agrégation** : les observations valides contribuent aux statistiques de trafic.
5. **Suppression** : les observations brutes sont supprimées à l'expiration de leur durée de conservation.

Les statistiques agrégées peuvent ensuite servir aux estimations de trafic, sous réserve de respecter les règles de confidentialité applicables.

**Point important :** la durée exacte de conservation n'est pas encore définie. Nous ne devons donc pas fixer arbitrairement une durée dans le modèle de domaine.

## 2. Conséquence sur l'entité `ObservationGPS`

Nous conservons les attributs déjà retenus :

| Attribut | Type UML | Description |
|---|---|---|
| `id` | `UUID` | Identifiant de l'observation |
| `horodatage` | `DateTime` | Date et heure de l'observation |
| `latitude` | `Real` | Latitude mesurée |
| `longitude` | `Real` | Longitude mesurée |
| `precisionMetres` | `Real` | Précision estimée de la mesure |
| `vitesseMps` | `Real` | Vitesse mesurée en mètres par seconde |

Nous pouvons également conserver `dateExpiration : DateTime` si nous souhaitons représenter explicitement l'échéance de suppression dans le modèle.

Je recommande de l'ajouter, car cela rend la politique de conservation plus facile à exprimer dans les règles métier. Sa valeur exacte sera définie ultérieurement.

## 3. Conséquence sur les associations

Nous conservons les associations suivantes :

- `SessionNavigation` produit des `ObservationGPS`.
- Une `ObservationGPS` peut être associée à zéro ou un `SegmentRoutier` après le traitement cartographique.
- Un `SegmentRoutier` possède plusieurs `StatistiqueTrafic`.
- Les statistiques agrégées sont conservées indépendamment des observations brutes, selon leur propre politique de conservation.

Il faudra veiller à ce que les statistiques agrégées ne permettent pas de reconstituer inutilement les déplacements individuels.

## 4. Bilan des décisions métier

Nous avons maintenant défini les principales règles relatives à la navigation, aux conseils, aux estimations de trafic et à la confidentialité.

| Référence | Décision |
|---|---|
| RM-01 | Une seule session de navigation active par appareil. |
| RM-02 | Confirmation obligatoire avant le remplacement de l'itinéraire en cours. |
| RM-03 | Un conseil reste valable jusqu'à son traitement ou son expiration. |
| RM-04 | Navigation anonyme autorisée. |
| RM-05 | Consentement requis pour contribuer aux statistiques de trafic. |
| RM-06 | Association d'une observation à un segment après traitement. |
| RM-07 | Fiabilité des estimations liée à la qualité et à la quantité des données. |
| RM-08 | Utilisation du trafic récent, de l'historique ou d'une durée de référence. |
| RM-09 | Les signalements n'influencent pas directement le calcul des itinéraires dans le MVP. |
| RM-10 | Une session peut référencer la recherche qui l'a précédée. |
| RM-11 | Aucun compte ni renseignement personnel obligatoire. |
| RM-12 | Conservation limitée des observations GPS brutes, suivie de leur suppression. |




# Règle métier RM-13 : retrait du consentement

Lorsqu'un conducteur retire son consentement à la collecte des observations GPS destinées aux statistiques de trafic :

1. L'application cesse immédiatement les nouvelles collectes destinées à cette finalité.
2. Les observations brutes déjà recueillies sont traitées conformément à la politique de suppression applicable.
3. Les statistiques agrégées déjà calculées sont conservées ou supprimées selon leur politique propre, en tenant compte des exigences de confidentialité.
4. **La navigation reste disponible** si l'utilisateur a autorisé l'accès à sa position pour cette fonctionnalité.

### Conséquence sur `Conducteur`

Nous conservons les attributs suivants :

| Attribut | Type UML |
|---|---|
| `collecteAutorisee` | `Boolean` |
| `dateConsentement` | `DateTime [0..1]` |

La date du consentement est facultative. Pour conserver un historique précis des consentements et de leurs retraits, il faudrait éventuellement introduire un mécanisme distinct, mais ce n'est pas nécessaire à notre modèle de domaine actuel.

# Règle métier RM-14 : un conseil de changement d'itinéraire doit référencer l'itinéraire actuellement suivi et un itinéraire alternatif distinct.


# Règle métier RM-15 : changement d'itinéraire

Lorsqu'un conducteur accepte un conseil de changement d'itinéraire :

1. Le système vérifie que le conseil est toujours valide.
2. Le conducteur confirme son choix.
3. Le système termine la session de navigation actuelle.
4. Le conseil passe au statut `ACCEPTE`.
5. Le système crée une nouvelle `SessionNavigation` associée à l'itinéraire alternatif.
6. La nouvelle session passe au statut `EN_COURS`.

Si le conducteur refuse le changement, la session actuelle continue et le conseil passe au statut `IGNORE`.

**Point important pour notre modèle UML :** les deux sessions restent distinctes, mais leurs itinéraires et le conseil permettent de retracer le changement.

---



# Règle métier RM-11, précisée

- Un conducteur est représenté par une installation de l'application.
- Aucun compte ni aucune identité réelle ne sont nécessaires.
- Une installation peut effectuer plusieurs recherches d'itinéraires et sessions de navigation.
- Le consentement à la collecte GPS est associé à cette installation.
- La suppression des données de l'application peut entraîner la perte de cet identifiant local. Nous ne devons donc pas considérer cet identifiant comme permanent.

### Conséquence sur la classe `Conducteur`

Je propose de conserver les attributs déjà validés :

```plantuml
class Conducteur {
    collecteAutorisee : Boolean
    dateConsentement : DateTime [0..1]
}
```

Nous pourrons ajouter un `idInstallation : UUID` si nous voulons représenter explicitement l'identifiant de l'installation dans le modèle.

---


Parfait ! Nous validons **la règle métier RM-13 : retrait du consentement et suppression des observations GPS brutes**. ✅

# Règle RM-13, précisée

Lorsque le conducteur retire son consentement :

1. Le système arrête immédiatement la collecte de nouvelles observations GPS destinées aux statistiques de trafic.
2. Le système supprime immédiatement les observations GPS brutes encore conservées et associées à cette installation.
3. Les statistiques déjà agrégées restent soumises à leur propre politique de conservation.
4. Le conducteur peut continuer à utiliser la carte, rechercher un itinéraire et naviguer, à condition que l'autorisation de localisation du téléphone soit accordée.

**Distinction importante :** le consentement à contribuer aux statistiques de trafic est différent de l'autorisation d'accès à la localisation accordée au système Android.

---


# Règle RM-16

1. Pendant une session de navigation active, l'application collecte une observation GPS toutes les 5 secondes si le conducteur a consenti à contribuer aux statistiques de trafic.
2. Chaque observation contient l'horodatage, les coordonnées GPS, la précision et la vitesse mesurée.
3. Chaque observation reçoit une date d'expiration correspondant à une conservation maximale de 24 heures.
4. Si le consentement est absent ou retiré, la collecte destinée aux statistiques de trafic est désactivée.
5. La navigation peut continuer sans cette collecte.

**Précision technique :** la fréquence de 5 secondes est une valeur cible pour le MVP. Android peut retarder certaines mesures selon la disponibilité du GPS, les restrictions d'arrière-plan et les conditions de fonctionnement du téléphone.

---


# Règle RM-17

- La collecte commence lorsque la session de navigation passe au statut `EN_COURS`, si le conducteur a consenti à contribuer aux statistiques de trafic.
- L'application tente de collecter une observation toutes les 5 secondes.
- La collecte s'arrête lorsque la session se termine ou est annulée.
- Si le conducteur retire son consentement, la collecte s'arrête immédiatement, même si la navigation continue.
- Les observations brutes restent soumises à la durée maximale de conservation de 24 heures.

**Conséquence UML :** l'association déjà prévue entre `SessionNavigation` et `ObservationGPS` est cohérente avec cette règle.

```plantuml
SessionNavigation "1" -- "0..*" ObservationGPS : produit
```



# Règle RM-18

Le système vérifie chaque observation GPS avant de l'utiliser pour calculer les statistiques de trafic.

Il rejette notamment les observations :
- dont la précision GPS dépasse le seuil autorisé ;
- dont la vitesse est physiquement irréaliste ;
- dont les coordonnées sont invalides ;
- dont les données sont incomplètes ou incohérentes.

Les seuils devront être définis et configurables. Une observation rejetée ne doit pas contribuer aux statistiques de trafic.

**Attention :** une observation rejetée ne doit pas nécessairement être supprimée immédiatement. Sa suppression reste régie par les règles de confidentialité et de conservation, notamment la suppression immédiate en cas de retrait du consentement et la conservation maximale de 24 heures.


# Règle RM-19

1. Le système reçoit une observation GPS pendant une session de navigation active, si le conducteur a consenti à contribuer aux statistiques de trafic.
2. Il vérifie la validité de l'observation selon les critères de filtrage strict définis dans RM-18.
3. Si l'observation est valide, elle est conservée temporairement pour être traitée.
4. Le moteur de traitement analyse les observations et tente de les associer aux segments routiers correspondants (*map matching*).
5. Seules les observations correctement associées à un segment sont utilisées pour calculer les statistiques de trafic.
6. Les observations non associables ne contribuent pas aux statistiques et restent soumises aux règles de conservation et de suppression.

### Conséquence sur notre modèle UML

Nous conservons l'association suivante :

```plantuml
SegmentRoutier "0..1" -- "0..*" ObservationGPS : association apres traitement
```

La multiplicité `0..1` côté `SegmentRoutier` signifie qu'une observation peut ne pas encore être associée à un segment, ou ne pas pouvoir l'être. Une observation ne sera associée qu'à un seul segment dans notre modèle actuel.




# Règle RM-20

Le moteur de trafic traite les observations GPS valides et correctement associées aux segments routiers.

Pour chaque segment routier et chaque fenêtre de 5 minutes, il :

1. Regroupe les observations exploitables.
2. Calcule la vitesse moyenne observée.
3. Compte le nombre d'observations utilisées.
4. Évalue le niveau de confiance de l'estimation.
5. Enregistre les statistiques pour permettre leur exploitation par le moteur de calcul d'itinéraires.

Si les données disponibles sont insuffisantes, le système ne doit pas présenter l'estimation comme fiable. Il peut utiliser les sources de remplacement déjà définies : profil historique, durée de référence du fournisseur d'itinéraires ou estimation indisponible.

**Conséquence UML :** la classe `StatistiqueTrafic` représente les résultats agrégés pour un segment et une période.

```plantuml
class StatistiqueTrafic {
    id : UUID
    debutPeriode : DateTime
    finPeriode : DateTime
    vitesseMoyenneMps : Real
    nombreObservations : Integer
    niveauConfiance : Real
}
```

Une règle de cohérence à ajouter : `finPeriode` doit être postérieure à `debutPeriode`, et la durée d'une fenêtre de calcul doit être de 5 minutes.

---


# Règle RM-21

Pour chaque segment routier et chaque fenêtre de calcul :

- **5 observations ou plus :** le système peut calculer une estimation de vitesse moyenne.
- **Moins de 5 observations :** les données sont considérées comme insuffisantes pour produire une nouvelle estimation basée sur cette fenêtre.
- Le système peut alors utiliser les sources de remplacement déjà définies : profil historique, durée de référence du fournisseur d'itinéraires ou estimation indisponible.

Attention : atteindre 5 observations autorise le calcul, mais ne garantit pas à lui seul une estimation fiable. Le niveau de confiance doit également tenir compte de la qualité et de la cohérence des données.

Le seuil de 5 observations est une valeur initiale pour le MVP, qui pourra être ajustée après les essais sur le terrain.

---

# Règle RM-22

Pour chaque `StatistiqueTrafic` :

1. Le système enregistre le début et la fin de la fenêtre de calcul de 5 minutes.
2. À la fin de cette fenêtre, la statistique peut être utilisée comme estimation récente si elle satisfait les critères de qualité et le seuil minimal d'observations.
3. Elle reste considérée comme récente pendant les 15 minutes suivant la fin de sa fenêtre.
4. Au-delà de ce délai, elle ne doit plus servir à représenter le trafic actuel.
5. Elle peut néanmoins être conservée pour alimenter les analyses historiques, selon la politique de conservation des statistiques agrégées.

**Exemple :** une fenêtre se termine à 10 h 05. La statistique peut être utilisée comme donnée récente jusqu'à 10 h 20. Après cette échéance, le système recherche une autre source d'estimation.

Cette durée de validité est un paramètre initial du MVP, à ajuster après les tests sur le terrain.

---


# Règle RM-23

Pour chaque `StatistiqueTrafic`, le système évalue la fiabilité de l'estimation en tenant compte de trois facteurs :

1. **Quantité des observations :** plus le nombre d'observations valides est élevé, plus l'estimation peut être fiable.
2. **Cohérence des vitesses :** des vitesses proches les unes des autres renforcent la confiance, tandis qu'une forte dispersion peut la réduire.
3. **Qualité GPS :** les mesures GPS de bonne qualité renforcent la confiance accordée aux données utilisées.

Le seuil minimal de 5 observations reste obligatoire. Le calcul du niveau de confiance ne remplace pas cette règle.

### Conséquence sur le modèle UML

Nous conservons l'attribut existant :

```plantuml
niveauConfiance : Real
```

Je recommande de définir sa plage de valeurs comme étant comprise entre `0.0` et `1.0` :

- `0.0` : confiance nulle ;
- `0.5` : confiance intermédiaire ;
- `1.0` : confiance maximale.

La formule exacte devra être définie et calibrée lors de la conception du moteur de trafic. Ces exemples décrivent une échelle proposée, pas des seuils de fiabilité déjà validés.

---

# Règle RM-24

Le système utilise une statistique de trafic récente si les conditions suivantes sont toutes remplies :

1. Elle concerne le segment routier recherché.
2. Elle provient d'une fenêtre de calcul de 5 minutes.
3. Elle contient au moins 5 observations GPS valides.
4. Elle respecte la durée de validité de 15 minutes.
5. Son niveau de confiance est supérieur ou égal à `0.6`.

Si une condition n'est pas satisfaite, le système recherche une autre source d'estimation selon l'ordre déjà défini :

1. Trafic récent suffisamment fiable.
2. Profil historique.
3. Durée de référence fournie par le service de calcul d'itinéraire.
4. Estimation indisponible.

Le seuil `0.6` est un paramètre initial du MVP, qui devra être calibré avec des données réelles.

---


# Règle RM-25

Un `ProfilHistorique` est considéré comme exploitable si :

1. Il correspond au segment routier concerné.
2. Il correspond au jour de la semaine et à la tranche horaire recherchés.
3. Il possède au moins **10 échantillons**.
4. Son niveau de confiance est supérieur ou égal à `0.6`.

Si aucun profil ne satisfait ces conditions, le système passe à la source suivante : la durée de référence fournie par le service de calcul d'itinéraire.

Les seuils de 10 échantillons et de `0.6` sont des paramètres initiaux du MVP, à ajuster après les tests.

---


# Règle RM-26

Chaque profil historique est défini par :
- un segment routier ;
- un jour de la semaine ;
- une tranche horaire de 2 heures ;
- une durée typique de parcours ;
- un nombre d'échantillons ;
- un niveau de confiance.

Les 12 tranches sont les suivantes :

| Tranche | Intervalle |
|---|---|
| T1 | 00:00 à 02:00 |
| T2 | 02:00 à 04:00 |
| T3 | 04:00 à 06:00 |
| T4 | 06:00 à 08:00 |
| T5 | 08:00 à 10:00 |
| T6 | 10:00 à 12:00 |
| T7 | 12:00 à 14:00 |
| T8 | 14:00 à 16:00 |
| T9 | 16:00 à 18:00 |
| T10 | 18:00 à 20:00 |
| T11 | 20:00 à 22:00 |
| T12 | 22:00 à 00:00 |

**Petite précision technique :** les intervalles doivent être interprétés comme des intervalles semi-ouverts, par exemple `[06:00, 08:00[`. Ainsi, une observation à 08:00 appartient à T5, et non à T4. Cela évite toute ambiguïté aux frontières.

Pour faciliter l'implémentation, nous pourrions remplacer `trancheHoraire : String` par un identifiant d'énumération, tel que `TrancheHoraire`, contenant `T1` à `T12`.

---


# Règle RM-27

Pour chaque segment routier, jour de la semaine et tranche horaire :

1. Le système récupère les durées de parcours valides correspondant à ce profil.
2. Il trie ces durées par ordre croissant.
3. Il calcule leur médiane.
4. Il enregistre le résultat dans `dureeTypiqueSecondes`.

**Exemple :** les durées observées sont de 300, 320, 330, 350 et 1 200 secondes.

La médiane est de **330 secondes**, soit 5 minutes et 30 secondes. La durée exceptionnelle de 1 200 secondes influence peu le résultat, contrairement à une moyenne arithmétique.

Pour un nombre pair d'échantillons, la médiane est la moyenne des deux valeurs centrales.

---


# Règle RM-28

Une fois par jour, le système :

1. Récupère les nouvelles données agrégées exploitables.
2. Regroupe les durées de parcours par segment routier, jour de la semaine et tranche horaire de deux heures.
3. Recalcule la durée typique à partir de la médiane des durées observées.
4. Met à jour le nombre d'échantillons disponibles.
5. Recalcule le niveau de confiance du profil.
6. Enregistre les profils actualisés pour les prochaines estimations d'itinéraires.

**Point important :** le recalcul quotidien ne signifie pas que les profils historiques sont supprimés puis reconstruits intégralement. Le système peut mettre à jour les profils existants à partir des nouvelles données disponibles.

Pour le MVP, ce traitement sera exécuté une fois par jour. L'heure exacte et la stratégie de traitement des données anciennes restent à définir pendant la conception technique.

---


# Règle RM-29

Lors du recalcul quotidien des profils historiques, le système :

1. Sélectionne les données agrégées correspondant aux 30 derniers jours.
2. Regroupe les données par segment routier, jour de la semaine et tranche horaire de deux heures.
3. Calcule la durée typique à partir de la médiane des durées observées.
4. Met à jour le nombre d'échantillons disponibles.
5. Recalcule le niveau de confiance.
6. Vérifie si le profil satisfait les critères d'utilisation : au moins 10 échantillons et un niveau de confiance supérieur ou égal à `0.6`.

Si un profil ne satisfait plus ces critères, il ne peut pas servir de source historique fiable pour une nouvelle estimation.

**Précision importante :** la fenêtre glissante de 30 jours définit les données utilisées pour calculer les profils. Elle ne signifie pas nécessairement que toutes les statistiques agrégées plus anciennes doivent être supprimées.

---

# Règle RM-30

Si un profil historique ne satisfait pas les critères d'utilisation, c'est-à-dire au moins **10 échantillons** et un niveau de confiance supérieur ou égal à **0,6**, le système l'écarte pour l'estimation actuelle.

Il passe ensuite à la source suivante :

1. **Trafic récent fiable** : statistique valide, suffisamment récente et présentant un niveau de confiance d'au moins 0,6.
2. **Profil historique fiable** : au moins 10 échantillons sur la fenêtre glissante de 30 jours et un niveau de confiance d'au moins 0,6.
3. **Durée de référence** : durée fournie par le service de calcul d'itinéraire, sans la présenter comme une mesure du trafic en temps réel.
4. **Estimation indisponible** : si aucune source n'est exploitable, le système signale que la durée estimée n'est pas disponible.

Cette règle maintient une logique cohérente : **le système ne doit pas inventer une estimation lorsque les données sont insuffisantes**.

---


# Règle RM-31

Lorsque les données de trafic récent et les profils historiques sont insuffisants, le système peut utiliser la durée de référence fournie par le service de calcul d'itinéraire.

Dans ce cas :

- La durée est affichée au conducteur.
- La source de l'estimation est identifiée comme `DUREE_REFERENCE`.
- Le système indique que les données de trafic actuelles sont insuffisantes.
- La durée de référence ne doit pas être présentée comme une mesure du trafic en temps réel.

Si aucune durée de référence n'est disponible, le système indique que l'estimation est indisponible.

**Conséquence UML :** notre énumération `SourceEstimation` permet déjà de représenter ce comportement :

```plantuml
enum SourceEstimation {
    TRAFIC_RECENT
    PROFIL_HISTORIQUE
    DUREE_REFERENCE
    INDISPONIBLE
}
```

Nous n'avons donc pas besoin d'ajouter une nouvelle classe pour cette règle.

---


# Règle RM-32

Pour comparer plusieurs itinéraires, le système :

1. Récupère la durée estimée de chaque itinéraire.
2. Classe les itinéraires par durée estimée croissante.
3. Affiche pour chaque itinéraire la durée estimée, la source de l'estimation et son niveau de confiance.
4. Signale clairement lorsqu'une durée provient du service de référence plutôt que de données de trafic suffisamment fiables.

**Exemple :**

| Rang | Itinéraire | Durée estimée | Source |
|---|---|---:|---|
| 1 | C | 18 min | Durée de référence |
| 2 | A | 20 min | Trafic récent |
| 3 | B | 23 min | Profil historique |

L'itinéraire C apparaît en premier, mais le conducteur est informé que sa durée ne reflète pas nécessairement le trafic actuel.

Une précision importante : **le classement ne garantit pas que le premier itinéraire sera réellement le plus rapide**. Il s'agit du classement selon les estimations disponibles.

---

# Règle RM-33

Pendant une session de navigation active, le système réévalue les durées estimées à intervalles de 5 minutes.

À chaque recalcul, il :

1. Récupère les statistiques de trafic disponibles.
2. Vérifie leur fraîcheur et leur niveau de confiance.
3. Recherche une source de remplacement si les données de trafic sont insuffisantes.
4. Met à jour la durée estimée et la source associée à chaque itinéraire concerné.
5. Informe le conducteur si une modification importante justifie un conseil de changement d'itinéraire.

Le recalcul périodique ne signifie pas que le système doit obligatoirement proposer un changement à chaque mise à jour. Un conseil ne doit être présenté que si les conditions définies pour son déclenchement sont satisfaites.

**Précision technique :** le recalcul toutes les 5 minutes est une fréquence cible pour le MVP. Il faudra aussi prévoir les cas où le réseau ou le fournisseur de calcul d'itinéraire est indisponible.

---


# Règle RM-34

Lors du recalcul périodique des durées pendant la navigation :

1. Le système compare la durée estimée de l'itinéraire actuel à celle d'une alternative.
2. Il calcule le gain de temps estimé.
3. Si ce gain est supérieur ou égal à **300 secondes (5 minutes)**, le système peut créer un `ConseilItineraire`.
4. Le conseil référence explicitement l'itinéraire actuel et l'itinéraire alternatif.
5. Le conducteur peut accepter ou ignorer le conseil.
6. Si le conducteur accepte, la session actuelle se termine et une nouvelle session démarre sur l'itinéraire alternatif, conformément à RM-15.

**Condition importante :** le gain doit être calculé à partir de durées comparables, estimées pour le même trajet restant. Le système ne doit pas présenter une alternative comme avantageuse si les données disponibles ne permettent pas une comparaison pertinente.

### Conséquence sur la classe `ConseilItineraire`

L'attribut existant suffit pour enregistrer le gain estimé :

```plantuml
class ConseilItineraire {
    id : UUID
    dateCreation : DateTime
    dateExpiration : DateTime [0..1]
    gainTempsEstimeSecondes : Integer
    statut : StatutConseil
}
```

Les associations validées sont :

```plantuml
ConseilItineraire "0..*" --> "1" Itineraire : itineraireActuel
ConseilItineraire "0..*" --> "1" Itineraire : itineraireAlternatif
```

---


# Règle RM-35

Pour une session de navigation active :

1. Avant de créer un `ConseilItineraire`, le système vérifie s'il existe déjà un conseil en attente pour la même session et le même itinéraire alternatif.
2. Si un conseil équivalent existe déjà, le système ne crée pas de doublon.
3. Si aucun conseil équivalent n'existe et que le gain de temps estimé atteint le seuil de 5 minutes, le système peut créer un nouveau conseil.
4. Un conseil accepté, ignoré ou devenu obsolète ne bloque pas indéfiniment la création d'un nouveau conseil si les conditions se présentent à nouveau.

**Point de conception :** la vérification porte sur le conseil en attente associé à la session actuelle et à l'alternative proposée. Deux conseils proposant des itinéraires différents ne sont pas considérés comme des doublons.

---



# Règle RM-36

Un `ConseilItineraire` devient obsolète lorsque l'une des conditions suivantes est remplie :

1. **L'itinéraire alternatif n'est plus disponible.** Le système ne peut plus proposer cet itinéraire.
2. **Le gain de temps estimé passe sous 5 minutes.** L'alternative ne satisfait plus le seuil minimal défini dans RM-34.
3. **La session de navigation actuelle se termine.** Le conseil n'est plus pertinent pour cette session.

Lorsque le conseil devient obsolète, son statut passe à `EXPIRE`.

Cette règle est cohérente avec les statuts que nous avons déjà définis :

```plantuml
enum StatutConseil {
    EN_ATTENTE
    ACCEPTE
    IGNORE
    EXPIRE
}
```

**Précision :** une diminution du gain de temps ne rend pas automatiquement le conseil obsolète. Tant que le gain reste supérieur ou égal à 5 minutes et que les autres conditions sont satisfaites, le conseil peut rester en attente.

---


# Règle RM-37

Lorsqu'il détecte plusieurs itinéraires alternatifs admissibles, le système :

1. Identifie les alternatives disponibles pour le trajet restant.
2. Élimine celles qui ne respectent pas le gain minimal de 5 minutes.
3. Compare les gains de temps estimés des alternatives restantes.
4. Sélectionne celle qui offre le gain de temps estimé le plus élevé.
5. Vérifie qu'aucun conseil équivalent n'est déjà en attente pour la session actuelle.
6. Crée un `ConseilItineraire` pour l'alternative retenue.

**Exemple :**

| Alternative | Gain estimé | Décision |
|---|---:|---|
| Itinéraire B | 7 minutes | Non retenu |
| Itinéraire C | 12 minutes | Retenu |
| Itinéraire D | 3 minutes | Écarté |

Le système propose uniquement l'itinéraire C.

Cette sélection repose sur les estimations disponibles. Le système doit continuer à afficher la source et le niveau de confiance de l'estimation.

---


# **RM-38 : Départage des itinéraires offrant un gain de temps équivalent**

Lorsque plusieurs itinéraires alternatifs présentent un gain de temps estimé identique par rapport à l’itinéraire actuel, le système privilégie celui dont le niveau de confiance de l’estimation est le plus élevé.

Si les niveaux de confiance sont également identiques, le système utilise un critère secondaire de départage, qui reste à définir.


**RM-38 : Départage des itinéraires offrant un gain de temps équivalent**

Lorsque plusieurs itinéraires alternatifs présentent un gain de temps estimé identique par rapport à l’itinéraire actuel, le système privilégie celui dont le niveau de confiance de l’estimation est le plus élevé.

Si les niveaux de confiance sont également identiques, le système privilégie l’itinéraire dont la distance restante est la plus courte.



**RM-39 : Déclenchement du recalcul des estimations et des conseils**

Pendant une session de navigation active, le système recalcule les estimations de durée toutes les 5 minutes.

Un recalcul anticipé est également déclenché lorsqu’un événement important susceptible de modifier significativement les conditions du trajet est détecté et que l’information est disponible, suffisamment fiable et exploitable.

Pour le MVP, les événements anticipés sont limités aux informations validées disponibles dans le système. Un signalement non validé ne suffit pas, à lui seul, à déclencher un changement d’itinéraire.

Après chaque recalcul, le système réévalue les itinéraires alternatifs selon les règles RM-34 à RM-38.


**RM-40 : Regroupement des événements déclenchant un recalcul**

Lorsqu’un ou plusieurs événements importants surviennent pendant une session de navigation active, le système regroupe les événements rapprochés afin de déclencher un seul recalcul des estimations et des conseils d’itinéraire.

Pour le MVP, le délai de regroupement est fixé à **10 secondes**. Les événements reçus pendant cette fenêtre sont traités ensemble à son expiration.

Le système évite les recalculs simultanés pour une même session de navigation. Le recalcul périodique prévu par RM-39 reste applicable.

Un événement critique nécessitant une réaction immédiate pourra faire l’objet d’un traitement prioritaire si cette exception est définie ultérieurement.


**RM-41 : Continuité de la navigation en cas de perte de connexion**

Lorsqu’une connexion réseau est indisponible pendant une session de navigation active, le système conserve le dernier itinéraire calculé et continue le guidage local lorsque les données nécessaires sont disponibles.

Les recalculs nécessitant un accès au fournisseur externe sont suspendus jusqu’au rétablissement de la connexion.

Le système indique à l’utilisateur que la connexion est perdue et que les estimations de trafic peuvent être obsolètes. Il ne présente pas les anciennes données comme des informations de trafic en temps réel.

Lorsque la connexion est rétablie, le système reprend les recalculs selon les règles RM-39 et RM-40.

La continuité du guidage dépend de la disponibilité des données d’itinéraire en mémoire et du fonctionnement du GPS. Cette règle ne garantit pas une navigation entièrement hors ligne.



**RM-42 : Gestion de la perte du signal GPS**

Lorsqu’une position GPS fiable n’est plus disponible pendant une session de navigation active, le système conserve le dernier itinéraire calculé et affiche la dernière position connue avec un indicateur signalant qu’elle peut être obsolète.

Les traitements nécessitant une position fiable, notamment la collecte de nouvelles observations GPS pour les statistiques de trafic et la mise à jour de la progression sur l’itinéraire, sont suspendus jusqu’au rétablissement du signal.

Le système informe l’utilisateur de la perte du signal GPS et ne présente pas la dernière position connue comme sa position actuelle.

Lorsque le GPS redevient disponible et fournit une position suffisamment fiable, le système reprend les traitements concernés.

Cette règle ne garantit pas la continuité du guidage dynamique pendant toute la durée de la perte du signal GPS.


**RM-43 : Conservation des observations GPS lors d’une interruption du signal**

Lorsqu’une interruption du signal GPS survient pendant une session de navigation, le système conserve les observations déjà collectées qui satisfont aux critères de validité définis par RM-18.

La collecte reprend lorsque le GPS fournit à nouveau des positions suffisamment fiables, conformément à RM-16.

Le système ne génère ni n’interpole de positions manquantes pour les utiliser comme des observations GPS réelles dans le calcul des statistiques de trafic.

Les observations conservées restent soumises aux règles de traitement, d’association aux segments routiers, d’agrégation et de suppression définies par RM-12, RM-19 et RM-20.



**RM-44 : Retrait du consentement pendant une session de navigation**

Lorsque l’utilisateur retire son consentement à contribuer aux statistiques de trafic pendant une session de navigation active, le système :

1. Arrête immédiatement la collecte de nouvelles observations GPS destinées aux statistiques de trafic.
2. Supprime immédiatement les observations GPS brutes déjà collectées et associées à l’installation concernée, conformément à RM-13.
3. Maintient la navigation active, sous réserve que l’autorisation de localisation du téléphone soit toujours accordée et que les données nécessaires au guidage soient disponibles.
4. Continue à utiliser la position GPS pour le guidage, sans transmettre ni conserver de nouvelles observations à des fins de statistiques de trafic.
5. N’interrompt pas les autres fonctionnalités de navigation qui ne dépendent pas de cette collecte.

Le retrait de ce consentement ne révoque pas automatiquement l’autorisation de localisation accordée au système Android.



**RM-45 : Révocation de l’autorisation de localisation Android**

Lorsque l’utilisateur révoque l’autorisation de localisation accordée à l’application pendant une session de navigation active, le système :

1. Conserve l’itinéraire courant et les informations de navigation déjà disponibles.
2. Suspend le guidage dynamique nécessitant une position GPS actuelle.
3. Arrête la collecte des observations GPS et les traitements qui nécessitent une nouvelle position.
4. Informe l’utilisateur que l’autorisation de localisation est nécessaire pour reprendre le guidage dynamique.
5. Permet à l’utilisateur de rétablir l’autorisation de localisation sans devoir recommencer sa recherche d’itinéraire.
6. Reprend les traitements dépendant de la position lorsque l’autorisation est rétablie et qu’une position suffisamment fiable est disponible.

La révocation de l’autorisation de localisation ne termine pas automatiquement la session de navigation. Elle ne doit pas non plus être interprétée comme un retrait du consentement à contribuer aux statistiques de trafic : ces deux autorisations restent distinctes.



**RM-46 : Maintien de la navigation en arrière-plan**

Lorsqu’une session de navigation est active et que l’utilisateur met l’application en arrière-plan ou verrouille son téléphone, le système maintient le guidage en arrière-plan tant que les autorisations nécessaires et les conditions techniques le permettent.

Le système doit :

1. Maintenir le suivi de la position et les instructions de navigation lorsque cela est autorisé par Android.
2. Afficher une notification persistante indiquant qu’une navigation est en cours.
3. Continuer la collecte des observations GPS destinées aux statistiques de trafic uniquement si le consentement requis est actif et si les conditions de collecte sont respectées.
4. Respecter les autorisations Android, les restrictions d’exécution en arrière-plan et les contraintes de consommation énergétique.
5. Suspendre les traitements dépendant de la position lorsque celle-ci n’est plus disponible ou suffisamment fiable.
6. Préserver l’état de la session afin de permettre à l’utilisateur de retrouver son trajet lorsqu’il revient dans l’application.

Le maintien du guidage en arrière-plan ne constitue pas une garantie de fonctionnement ininterrompu si Android arrête le processus ou si les autorisations nécessaires sont révoquées.



**RM-47 : Restauration d’une session après arrêt du processus**

Lorsque le processus de l’application est arrêté par Android pendant une session de navigation active, le système doit permettre la restauration de cette session lorsque les mécanismes de redémarrage ou de relancement disponibles le permettent.

Lors de la reprise, le système doit :

1. Restaurer l’état persistant de la session et le dernier itinéraire connu.
2. Vérifier que les autorisations nécessaires sont toujours accordées.
3. Vérifier la disponibilité du GPS et obtenir une nouvelle position suffisamment fiable avant de reprendre le guidage dynamique.
4. Vérifier la disponibilité des données nécessaires à la navigation.
5. Reprendre le guidage si les conditions requises sont satisfaites ; sinon, conserver l’itinéraire affiché et informer l’utilisateur des limitations.
6. Éviter de créer une seconde session active si une session précédente est restaurée.

La restauration n’est pas garantie après une fermeture forcée par l’utilisateur, une suppression des données de l’application ou un redémarrage dans des conditions empêchant son exécution.




**RM-48 : Sauvegarde périodique de l’état de navigation**

Pendant une session de navigation active, le système sauvegarde l’état de la session toutes les 5 secondes.

L’état sauvegardé comprend au minimum :
- L’identifiant de la session active.
- L’identifiant de l’itinéraire courant.
- La progression connue sur l’itinéraire.
- La dernière position GPS fiable et son horodatage.
- La date et l’heure de la dernière sauvegarde.

La sauvegarde de progression est distincte de la collecte des observations GPS destinées aux statistiques de trafic. Elle ne doit pas contourner les règles de consentement et de suppression des données de localisation.

Après un arrêt inattendu du processus, le système utilise le dernier état sauvegardé pour restaurer la session, sous réserve des conditions définies par RM-47. La dernière position enregistrée reste identifiée comme une position historique jusqu’à l’obtention d’une nouvelle position fiable.





**RM-49 : Persistance locale de l’état de navigation**

L’application utilise une base de données SQLite locale pour enregistrer durablement l’état nécessaire à la restauration d’une session de navigation.

L’état est sauvegardé toutes les 5 secondes, conformément à RM-48.

La persistance locale doit :
1. Permettre de retrouver la dernière session active après un arrêt inattendu du processus.
2. Conserver l’identifiant de l’itinéraire courant et la dernière progression connue.
3. Distinguer la dernière position connue d’une position GPS actuelle.
4. Fonctionner sans connexion Internet.
5. Respecter les règles de confidentialité et de suppression des données de localisation.
6. Éviter de restaurer plusieurs sessions actives simultanément sur un même appareil.

La base SQLite sert à la persistance locale de l’application. Elle ne remplace pas la base de données PostgreSQL/PostGIS du serveur, qui conserve les données partagées nécessaires au fonctionnement du système.




**RM-50 : Nettoyage de l’état d’une session terminée**

Lorsqu’une session de navigation est terminée ou annulée, le système supprime immédiatement de la base SQLite l’état local utilisé pour restaurer cette session comme navigation active.

Le système doit :
1. Supprimer l’état de restauration de la session terminée.
2. Ne conserver que les données strictement nécessaires aux fonctionnalités explicitement prévues, comme un éventuel résumé du trajet.
3. Appliquer aux données de localisation conservées les règles de confidentialité et de suppression correspondantes.
4. Maintenir la distinction entre l’état local de navigation, les observations GPS brutes et les statistiques de trafic agrégées.
5. S’assurer qu’une session terminée ne soit pas restaurée automatiquement comme une navigation active.

La suppression de l’état local de navigation n’entraîne pas automatiquement la suppression des statistiques de trafic agrégées, qui suivent leur propre politique de conservation.




**RM-51 : Historique local des trajets**

L’application conserve localement, dans SQLite, un historique des trajets terminés contenant uniquement les informations nécessaires à leur consultation.

Chaque entrée d’historique comprend au minimum :
- La date et l’heure de début du trajet.
- La date et l’heure de fin du trajet.
- La distance parcourue, si elle est disponible.
- La durée totale du trajet.
- Le statut final de la session.

L’historique ne conserve pas le parcours géographique détaillé ni les observations GPS brutes.

Les données sont stockées localement sur l’appareil et ne sont pas transmises au serveur uniquement pour constituer cet historique.

La suppression de l’historique local est indépendante de la suppression des observations GPS brutes et de la conservation des statistiques de trafic agrégées.




**RM-52 : Durée de conservation de l’historique des trajets**

L’application conserve localement dans SQLite les entrées d’historique des trajets terminés pendant une durée maximale de 30 jours à compter de la fin de chaque trajet.

Le système doit :
1. Enregistrer la date de fin du trajet afin de déterminer son expiration.
2. Supprimer automatiquement les entrées dont la durée de conservation dépasse 30 jours.
3. Effectuer le nettoyage à des moments appropriés, notamment au lancement de l’application et périodiquement lorsque celle-ci est active.
4. Ne conserver dans cet historique ni le parcours géographique détaillé ni les observations GPS brutes.
5. Permettre à l’utilisateur de supprimer manuellement son historique avant son expiration.

Cette durée concerne uniquement l’historique local des trajets. Elle ne modifie pas les règles de conservation des observations GPS brutes ni celles des statistiques de trafic agrégées.



**RM-53 : Suppression manuelle de l’historique des trajets**

L’application permet à l’utilisateur de gérer son historique local des trajets.

Le système doit permettre :
1. La suppression individuelle d’une entrée d’historique.
2. La suppression de l’intégralité de l’historique local.
3. La mise à jour immédiate de l’affichage après une suppression.
4. La suppression effective des entrées correspondantes dans la base SQLite.
5. Le maintien des règles de conservation et de suppression applicables aux autres catégories de données.

La suppression d’un trajet dans l’historique local ne supprime pas automatiquement les statistiques de trafic agrégées auxquelles ses observations auraient contribué.




**RM-54 : Confirmation avant suppression complète de l’historique**

Lorsque l’utilisateur demande la suppression de l’intégralité de son historique de trajets, l’application affiche une boîte de dialogue de confirmation avant d’effectuer la suppression.

Le système doit :
1. Présenter clairement les conséquences de la suppression.
2. Proposer une action de confirmation et une action d’annulation.
3. Supprimer toutes les entrées de l’historique local uniquement après confirmation.
4. Ne modifier aucune donnée si l’utilisateur annule l’opération.
5. Mettre à jour l’affichage après la suppression effective.

La suppression individuelle d’un trajet ne nécessite pas cette confirmation globale, sauf si une règle d’interface spécifique est définie ultérieurement.


**RM-55 : Suppression individuelle d’un trajet**

Lorsque l’utilisateur demande la suppression d’une entrée de son historique, l’application supprime immédiatement l’entrée sélectionnée de la base SQLite, sans demander de confirmation supplémentaire.

Le système doit :
1. Supprimer uniquement l’entrée sélectionnée.
2. Mettre à jour immédiatement l’affichage de l’historique.
3. Préserver les autres entrées de l’historique.
4. Ne pas supprimer automatiquement les statistiques de trafic agrégées associées aux observations ayant contribué au trajet.
5. Respecter les règles de confidentialité et de conservation applicables aux autres données.


**RM-56 : Suppression des données locales après désinstallation**

L’historique des trajets est conservé exclusivement dans la base SQLite locale de l’application. Aucune synchronisation de cet historique avec le serveur n’est prévue dans le MVP.

Lors de la désinstallation de l’application, les données locales de l’application, notamment l’historique des trajets, sont considérées comme supprimées avec les données associées à l’installation.

Le système ne prévoit aucun mécanisme de restauration de cet historique après réinstallation.

Cette règle concerne l’historique local des trajets. Les données éventuellement transmises au serveur, notamment les statistiques de trafic agrégées, restent soumises à leurs propres règles de conservation et de suppression.




**RM-57 : Absence d’exportation de l’historique dans le MVP**

L’application ne propose aucune fonctionnalité d’exportation de l’historique des trajets dans le MVP.

L’historique reste stocké localement dans SQLite et peut être consulté, supprimé individuellement ou intégralement depuis l’application.

Aucun mécanisme d’exportation vers un fichier externe ni de synchronisation distante n’est prévu pour cette fonctionnalité dans le MVP.

Une fonctionnalité d’exportation pourra être envisagée dans une évolution ultérieure du produit.




**RM-58 : Gestion de l’espace de stockage local**

Lorsque l’espace de stockage nécessaire au fonctionnement de l’application devient insuffisant, le système applique une politique de nettoyage progressive.

Le système doit :

1. Identifier et supprimer les données temporaires qui ne sont plus nécessaires.
2. Supprimer les entrées d’historique des trajets ayant dépassé leur durée de conservation de 30 jours, conformément à RM-52.
3. Préserver les données persistantes encore nécessaires, notamment l’état d’une session de navigation active.
4. Ne pas supprimer automatiquement les trajets encore valides de l’historique pour libérer de l’espace.
5. Avertir l’utilisateur si l’espace reste insuffisant après le nettoyage.
6. Gérer les erreurs de stockage sans corrompre la base SQLite ni compromettre inutilement la session de navigation en cours.

Le nettoyage ne doit pas contourner les règles de confidentialité et de suppression des données GPS. Les observations brutes, les données temporaires, l’historique local et les données de navigation active restent soumis à leurs politiques respectives.



**RM-59 : Gestion des erreurs de sauvegarde de l’état de navigation**

Lorsqu’une erreur survient pendant la sauvegarde de l’état d’une session de navigation dans SQLite, le système doit tenter de maintenir le guidage si les conditions nécessaires restent réunies.

Le système doit :

1. Détecter l’échec de la sauvegarde.
2. Informer l’utilisateur que la progression récente n’a pas pu être enregistrée et que la restauration de la session pourrait être compromise.
3. Continuer le guidage tant que les données nécessaires sont disponibles et que les conditions de navigation sont satisfaites.
4. Réessayer la sauvegarde lorsque cela est possible, en évitant les tentatives répétées trop fréquentes.
5. Vérifier l’intégrité des données avant de reprendre les écritures après une erreur susceptible d’affecter la base.
6. Éviter qu’un échec de sauvegarde entraîne la corruption des données déjà enregistrées.

Le système ne doit pas prétendre que l’état est sauvegardé lorsque l’écriture a échoué. La continuité du guidage et la persistance de son état sont deux responsabilités distinctes.




**RM-60 : Avertissement persistant en cas d’erreurs de sauvegarde**

Lorsque les sauvegardes de l’état de navigation échouent de manière répétée, le système affiche un avertissement persistant informant l’utilisateur que la progression récente risque de ne pas pouvoir être restaurée.

Le système doit :
1. Afficher un seul avertissement pour un même épisode d’erreur.
2. Maintenir cet avertissement tant que les sauvegardes ne fonctionnent pas de nouveau.
3. Éviter d’afficher une nouvelle notification à chaque tentative de sauvegarde échouée.
4. Retirer l’avertissement lorsque le système confirme que les sauvegardes ont repris normalement.
5. Continuer le guidage si les conditions nécessaires restent réunies, conformément à RM-59.
6. Ne jamais indiquer que l’état de navigation est sauvegardé si l’écriture a échoué.

Un nouvel avertissement peut être affiché si un nouvel épisode d’erreur survient après la résolution du précédent.



**RM-61 : Journalisation locale des erreurs techniques**

L’application conserve localement des journaux techniques destinés à faciliter le diagnostic des erreurs rencontrées pendant son fonctionnement.

Le système doit :

1. Enregistrer les erreurs techniques pertinentes, notamment les erreurs SQLite, les échecs de sauvegarde et les indisponibilités des services externes.
2. Exclure les coordonnées GPS, les données personnelles et les informations sensibles des journaux.
3. Conserver les journaux pendant une durée maximale de 7 jours.
4. Supprimer automatiquement les entrées expirées.
5. Fonctionner sans transmettre automatiquement les journaux au serveur.
6. Éviter de consigner des informations confidentielles dans les messages d’erreur.
7. Limiter la quantité de journaux conservés afin de ne pas épuiser l’espace de stockage local.

Les journaux techniques sont distincts de l’historique des trajets, des observations GPS brutes et des statistiques de trafic. Chaque catégorie conserve sa propre politique de gestion des données.



**RM-62 : Limitation du volume des journaux techniques**

L’application impose une limite au volume de journaux techniques conservés localement afin de maîtriser l’utilisation de l’espace de stockage.

Le système doit :

1. Conserver les journaux techniques pendant une durée maximale de 7 jours, conformément à RM-61.
2. Appliquer une limite configurable au nombre d’entrées ou au volume total des journaux.
3. Lorsque cette limite est atteinte, supprimer les entrées les plus anciennes jusqu’à ce que le volume repasse sous la limite autorisée.
4. Supprimer également les journaux ayant dépassé leur durée de conservation, même si la limite de volume n’est pas atteinte.
5. Préserver autant que possible les informations techniques les plus récentes.
6. Continuer à exclure les coordonnées GPS, les données personnelles et les informations sensibles des journaux.

La limite exacte de volume ou de nombre d’entrées sera définie lors de la conception technique.



**RM-63 : Limites de stockage des journaux techniques**

L’application impose deux limites cumulatives aux journaux techniques locaux :

- **Nombre maximal d’entrées :** 1 000.
- **Volume maximal :** 5 Mo.

Lorsqu’une nouvelle entrée risque de dépasser l’une de ces limites, le système supprime les entrées les plus anciennes jusqu’à ce que les deux limites soient respectées.

Le système doit également :
1. Supprimer les entrées expirées après 7 jours, conformément à RM-61.
2. Préserver autant que possible les informations techniques les plus récentes.
3. Éviter qu’une entrée exceptionnellement volumineuse empêche le fonctionnement normal de la journalisation.
4. Continuer à exclure les coordonnées GPS, les données personnelles et les informations sensibles.

La limite de 1 000 entrées et celle de 5 Mo s’appliquent simultanément. Le dépassement de l’une ou de l’autre suffit à déclencher le nettoyage.



**RM-64 : Accès aux journaux techniques**

Dans le MVP, l’application ne propose aucun écran permettant à l’utilisateur de consulter directement les journaux techniques.

Le système doit :
1. Conserver les journaux techniques localement conformément aux règles RM-61 à RM-63.
2. Réserver leur consultation aux outils de diagnostic internes utilisés pendant le développement et la maintenance.
3. Ne pas exposer les journaux techniques dans l’interface utilisateur standard.
4. Maintenir les règles d’exclusion des coordonnées GPS, des données personnelles et des informations sensibles.
5. Ne pas transmettre automatiquement les journaux au serveur.

Un écran de diagnostic pourra être envisagé dans une évolution ultérieure.



**RM-65 : Retour utilisateur et signalement de problèmes**

Dans le MVP, l’application propose un formulaire permettant à l’utilisateur de signaler un problème rencontré lors de son utilisation.

Le formulaire doit :
1. Permettre à l’utilisateur de décrire le problème rencontré.
2. Permettre, si nécessaire, de sélectionner une catégorie de problème, par exemple : GPS imprécis, itinéraire incorrect, problème de navigation ou autre.
3. Permettre à l’utilisateur de soumettre volontairement son retour.
4. Ne joindre aucun journal technique automatiquement.
5. Ne pas inclure automatiquement de coordonnées GPS ni de données personnelles dans le signalement.
6. Informer l’utilisateur si l’envoi nécessite une connexion Internet et échoue en raison de son indisponibilité.

Les retours utilisateurs sont distincts des signalements routiers prévus par RM-09 et EF-17. Ils servent à identifier les problèmes rencontrés dans l’application et ne modifient pas directement les calculs d’itinéraires ou les statistiques de trafic.



**RM-66 : Centralisation des retours utilisateurs**

L’application transmet les retours soumis volontairement par les utilisateurs à une API dédiée. Le serveur les enregistre dans PostgreSQL afin de permettre à l’équipe de développement de les consulter et de les exploiter pour améliorer l’application.

Le système doit :

1. Fournir une API dédiée à la soumission des retours utilisateurs.
2. Enregistrer chaque retour avec un identifiant unique, une date de création, une catégorie et une description.
3. Ne pas exiger la création d’un compte utilisateur pour soumettre un retour.
4. Ne pas joindre automatiquement les journaux techniques, les coordonnées GPS ou d’autres données personnelles.
5. Informer l’utilisateur lorsque l’envoi échoue, notamment en cas d’indisponibilité du réseau ou du serveur.
6. Valider les données reçues et limiter la taille des descriptions pour éviter les abus.
7. Protéger l’API contre les soumissions automatisées abusives.
8. Appliquer une politique de conservation et de suppression des retours côté serveur.

Les retours utilisateurs restent distincts des signalements routiers. Ils ne modifient pas directement le calcul des itinéraires ni les statistiques de trafic.



**RM-67 : Gestion administrative des retours utilisateurs**

Le système fournit une interface d’administration permettant aux membres autorisés de l’équipe de développement de consulter et de traiter les retours utilisateurs enregistrés dans PostgreSQL.

L’interface doit permettre de :

1. Consulter la liste des retours soumis par les utilisateurs.
2. Consulter le détail d’un retour, notamment sa catégorie, sa description et sa date de création.
3. Filtrer les retours selon leur catégorie et leur statut.
4. Modifier le statut d’un retour parmi les valeurs suivantes :
   - `NOUVEAU`
   - `EN_COURS`
   - `RESOLU`
   - `REJETE`
5. Consulter les retours les plus récents et identifier ceux qui nécessitent un traitement.
6. Restreindre l’accès à l’interface aux administrateurs autorisés.
7. Enregistrer les modifications de statut afin de conserver un suivi cohérent du traitement.

L’interface d’administration est distincte de l’application Android destinée aux conducteurs. Elle ne permet pas de modifier directement les itinéraires, les observations GPS ou les statistiques de trafic.



**RM-68 : Authentification sécurisée de l’administration**

L’accès à l’interface d’administration est réservé aux administrateurs autorisés. L’authentification repose sur une adresse e-mail, un mot de passe et un second facteur d’authentification.

Le système doit :

1. Vérifier les identifiants de l’administrateur.
2. Stocker les mots de passe sous forme de hachages sécurisés, jamais en clair.
3. Exiger la validation du second facteur avant d’autoriser l’accès à l’interface d’administration.
4. Protéger les sessions d’administration contre les accès non autorisés.
5. Limiter les tentatives d’authentification afin de réduire les risques d’attaque par force brute.
6. Permettre la révocation des sessions d’administration.
7. Ne pas autoriser l’inscription publique de nouveaux administrateurs.
8. Réserver la création, la modification et la désactivation des comptes administrateurs à un processus contrôlé.
9. Ne pas imposer cette authentification aux conducteurs utilisant les fonctionnalités publiques de navigation.

Le mécanisme précis du second facteur, par exemple une application d’authentification TOTP, sera choisi lors de la conception technique.



**RM-69 : Initialisation du compte administrateur**

Le système fournit un mécanisme d’initialisation permettant de créer le premier compte administrateur de manière contrôlée.

Le mécanisme doit :

1. Vérifier qu’aucun compte administrateur n’existe avant toute création.
2. Créer le premier compte uniquement si cette condition est satisfaite.
3. Exiger les informations d’authentification nécessaires sans inscrire de mot de passe en clair dans les journaux.
4. Initialiser le mécanisme d’authentification à deux facteurs conformément à RM-68.
5. Refuser toute nouvelle initialisation si un compte administrateur existe déjà.
6. Ne pas exposer ce mécanisme à travers un formulaire public accessible depuis Internet.
7. En cas d’échec, signaler l’erreur sans laisser un compte administrateur partiellement initialisé.
8. Permettre la création des administrateurs supplémentaires uniquement par un processus contrôlé et autorisé.

Cette commande d’initialisation est exécutée côté serveur dans un environnement sécurisé.




**RM-70 : Rôles et permissions d’administration**

Le système définit deux rôles pour contrôler l’accès à l’interface d’administration.

**1. `SUPER_ADMIN`**

Le super-administrateur dispose des permissions suivantes :
- Consulter et traiter les retours utilisateurs.
- Créer et gérer les comptes administrateurs.
- Attribuer et modifier les rôles d’administration.
- Désactiver les comptes administrateurs.
- Accéder aux fonctionnalités de configuration réservées à l’administration.

**2. `ADMIN`**

L’administrateur dispose des permissions suivantes :
- Consulter la liste des retours utilisateurs.
- Consulter le détail des retours.
- Filtrer les retours selon leur catégorie et leur statut.
- Modifier le statut des retours conformément à RM-67.

L’administrateur ne peut pas créer, désactiver ou modifier les comptes administrateurs ni attribuer des rôles.

**Règles communes**

- Chaque compte possède un rôle explicitement défini.
- Le serveur vérifie les permissions pour chaque opération protégée.
- L’interface masque les actions non autorisées, mais cette mesure ne remplace jamais la vérification côté serveur.
- L’authentification à deux facteurs définie par RM-68 s’applique aux deux rôles.
- La création du premier compte `SUPER_ADMIN` respecte RM-69.


**RM-71 : Journal d’audit des actions administratives**

Le système conserve un journal d’audit des actions sensibles effectuées sur l’interface d’administration.

Les événements à enregistrer comprennent :

1. Les connexions réussies et les échecs d’authentification.
2. Les modifications du statut des retours utilisateurs.
3. La création et la désactivation des comptes administrateurs.
4. Les changements de rôles.
5. Les opérations sensibles de configuration.
6. Les événements importants liés à l’authentification à deux facteurs.

Chaque entrée d’audit comprend, lorsque ces informations sont disponibles :
- Un identifiant unique.
- La date et l’heure de l’événement.
- L’identifiant du compte administrateur concerné.
- Le type d’action effectuée.
- Le résultat de l’opération : succès ou échec.
- La ressource concernée, si applicable.
- Un détail technique limité, nécessaire à la compréhension de l’événement.

**Contraintes de sécurité :**
- Les mots de passe, secrets 2FA, jetons de session et autres secrets d’authentification ne doivent jamais être enregistrés dans le journal.
- Les administrateurs ne peuvent pas modifier ou supprimer librement les entrées d’audit depuis l’interface ordinaire.
- L’accès au journal est réservé aux personnes autorisées.
- La durée de conservation et les modalités de purge du journal doivent être définies lors de la conception technique.



**RM-72 : Accès au journal d’audit**

La consultation du journal d’audit est réservée exclusivement aux comptes disposant du rôle `SUPER_ADMIN`.

Le système doit :
1. Autoriser le `SUPER_ADMIN` à consulter les événements d’audit enregistrés.
2. Refuser l’accès aux comptes disposant uniquement du rôle `ADMIN`.
3. Vérifier les permissions côté serveur pour chaque requête de consultation.
4. Empêcher la modification et la suppression des entrées d’audit depuis l’interface d’administration ordinaire.
5. Protéger les informations sensibles contenues dans les journaux.
6. Enregistrer les tentatives d’accès non autorisées au journal, conformément à RM-71.

Cette restriction concerne la consultation du journal d’audit. Elle ne modifie pas les permissions de gestion des retours utilisateurs définies par RM-70.




**RM-73 : Conservation du journal d’audit**

Le système conserve les entrées du journal d’audit pendant une durée maximale de 90 jours à compter de leur création.

Les règles suivantes s’appliquent :
1. Chaque entrée d’audit possède une date de création permettant de déterminer sa date d’expiration.
2. Les entrées ayant dépassé la période de conservation sont supprimées automatiquement.
3. La suppression des entrées expirées est exécutée par un mécanisme automatisé côté serveur.
4. Les erreurs de purge sont enregistrées dans les journaux techniques, sans exposer d’informations sensibles.
5. La purge ne doit pas supprimer les entrées encore valides.
6. Les entrées d’audit ne peuvent pas être modifiées ou supprimées individuellement par un administrateur depuis l’interface ordinaire.
7. La durée de conservation est configurable côté serveur, avec une valeur initiale de 90 jours.

**Restriction :** cette règle concerne uniquement le journal d’audit administratif. Elle ne modifie pas les durées de conservation des autres données du système.



**RM-74 : Intégrité du journal d’audit**

Le système doit protéger l’intégrité des entrées du journal d’audit contre les modifications et suppressions non autorisées.

Les mesures suivantes sont requises :

1. **Protection applicative :** aucune opération ordinaire de l’API ou de l’interface ne permet de modifier ou supprimer individuellement une entrée d’audit.
2. **Permissions SQL restrictives :** le compte de base de données utilisé par l’application ne dispose que des privilèges nécessaires à l’écriture et à la consultation autorisées. Les suppressions liées à la purge des événements expirés sont réservées à un mécanisme contrôlé.
3. **Chaîne cryptographique :** chaque entrée contient une empreinte cryptographique calculée à partir de son contenu et de l’empreinte de l’entrée précédente. La première entrée utilise une valeur initiale définie par le système.
4. **Vérification d’intégrité :** un mécanisme périodique vérifie la cohérence de la chaîne et signale les altérations détectées.
5. **Gestion des anomalies :** toute anomalie d’intégrité détectée génère une alerte technique et est traitée comme un incident de sécurité.
6. **Purge contrôlée :** la suppression automatique des entrées expirées, conformément à RM-73, doit tenir compte de la chaîne cryptographique afin de préserver la vérifiabilité des événements conservés.

**Limite de sécurité :** une chaîne de hachage stockée uniquement dans la même base de données ne garantit pas à elle seule l'inaltérabilité du journal. Une personne capable de modifier la base et de recalculer toute la chaîne pourrait contourner cette protection. Une protection contre ce scénario nécessiterait notamment un ancrage externe ou un stockage séparé.



**RM-75 : Vérification de l’intégrité du journal d’audit**

Le système vérifie l’intégrité du journal d’audit selon deux mécanismes complémentaires.

**1. Vérification lors de l’ajout**
- Chaque nouvelle entrée est associée à une empreinte cryptographique calculée à partir de son contenu et de l’empreinte de l’entrée précédente.
- Le système vérifie la cohérence de l’entrée avec la chaîne avant de confirmer son enregistrement.
- Si une anomalie est détectée, l’opération est traitée conformément à la politique de gestion des incidents de sécurité.

**2. Vérification complète quotidienne**
- Un processus automatisé parcourt quotidiennement la chaîne des entrées conservées.
- Il vérifie les empreintes, les liens entre les entrées et la cohérence de la séquence.
- Toute altération détectée génère une alerte technique.
- Le résultat du contrôle est enregistré dans un journal technique distinct, sans exposer de secrets d’authentification.

**3. Gestion des erreurs**
- Une vérification qui échoue ne doit jamais être présentée comme réussie.
- Les anomalies sont signalées aux personnes techniques autorisées.
- La procédure de récupération doit préserver les éléments nécessaires à l’analyse de l’incident.

**4. Compatibilité avec la purge**
Le contrôle quotidien tient compte de la conservation de 90 jours définie par RM-73 et de la suppression contrôlée des entrées expirées prévue par RM-74.



**RM-76 : Alertes en cas d’altération du journal d’audit**

Lorsqu’une vérification détecte une anomalie d’intégrité dans le journal d’audit, le système déclenche les actions suivantes :

1. **Enregistrement technique :** consigner l’anomalie dans un journal technique distinct, avec sa date, sa nature et les informations nécessaires au diagnostic, sans inclure de secrets d’authentification.
2. **Notification par courriel :** envoyer une notification au `SUPER_ADMIN` configuré pour recevoir les alertes de sécurité.
3. **Alerte dans l’interface :** afficher une alerte persistante dans l’interface d’administration jusqu’à ce qu’elle soit prise en compte par une personne autorisée.
4. **Gestion des échecs d’envoi :** si le courriel ne peut pas être envoyé, conserver l’incident et réessayer selon une politique de nouvelle tentative contrôlée.
5. **Traçabilité :** enregistrer les tentatives de notification et leur résultat dans les journaux techniques.
6. **Limitation des doublons :** regrouper les alertes correspondant à un même incident afin d’éviter l’envoi excessif de notifications.
7. **Protection de l’alerte :** seuls les administrateurs autorisés peuvent consulter les détails de l’incident. Le `SUPER_ADMIN` dispose de l’accès complet aux informations de sécurité.

**Important :** la prise en compte d’une alerte ne signifie pas que l’anomalie est corrigée. L’incident doit rester identifiable jusqu’à sa résolution selon une procédure contrôlée.



**RM-77 : Gestion des alertes de sécurité**

Le système applique les règles suivantes pour la gestion des alertes liées à l’intégrité du journal d’audit :

1. **Consultation :** les rôles `ADMIN` et `SUPER_ADMIN` peuvent consulter les alertes de sécurité.
2. **Prise en compte :** seul le `SUPER_ADMIN` peut marquer une alerte comme prise en compte.
3. **Clôture :** seul le `SUPER_ADMIN` peut clôturer un incident après vérification et traitement de sa cause.
4. **Traçabilité :** chaque prise en compte et chaque clôture sont enregistrées avec l’identifiant de l’administrateur, la date, l’action effectuée et le résultat.
5. **Protection :** un `ADMIN` ne peut ni modifier le statut d’une alerte ni supprimer un incident.
6. **Séparation des responsabilités :** la prise en compte d’une alerte ne vaut pas résolution. La clôture nécessite une action distincte.
7. **Contrôle d’accès :** toutes les opérations sont vérifiées côté serveur, indépendamment des restrictions affichées dans l’interface.



**RM-78 : Statuts des alertes de sécurité**

Chaque alerte de sécurité possède un statut permettant de suivre son traitement.

L’énumération `StatutAlerteSecurite` comprend les valeurs suivantes :

- `NOUVELLE` : l’alerte vient d’être créée et n’a pas encore été prise en compte.
- `PRISE_EN_COMPTE` : le `SUPER_ADMIN` a reconnu l’alerte et prévoit son traitement.
- `EN_INVESTIGATION` : l’analyse de l’incident est en cours.
- `RESOLUE` : la cause de l’incident a été traitée et sa résolution a été vérifiée.
- `FAUSSE_ALERTE` : après analyse, l’alerte est considérée comme non pertinente ou ne correspond pas à une anomalie réelle.

**Règles de gestion :**

1. Toute nouvelle alerte reçoit automatiquement le statut `NOUVELLE`.
2. Seul le `SUPER_ADMIN` peut modifier le statut d’une alerte.
3. Les transitions de statut sont contrôlées côté serveur.
4. Chaque changement de statut est enregistré dans le journal d’audit, conformément aux règles de traçabilité existantes.
5. Une alerte marquée `RESOLUE` ou `FAUSSE_ALERTE` conserve son historique pour permettre les vérifications ultérieures.
6. La clôture ne supprime jamais l’alerte ni les informations nécessaires à l’analyse de l’incident.
7. Une alerte ne peut être marquée `FAUSSE_ALERTE` qu’après une vérification documentée.



**RM-79 : Regroupement des alertes de sécurité**

Le système doit limiter les alertes répétitives tout en conservant la traçabilité des incidents de sécurité.

Les règles suivantes s’appliquent :

1. **Détection d’un doublon :** lorsqu’une anomalie similaire à une anomalie déjà signalée est détectée, le système recherche une alerte correspondante encore active.
2. **Regroupement :** si une alerte correspondante existe avec le statut `NOUVELLE`, `PRISE_EN_COMPTE` ou `EN_INVESTIGATION`, la nouvelle détection est rattachée à cette alerte au lieu de créer une nouvelle alerte.
3. **Nouvel incident :** si l’alerte précédente est `RESOLUE` ou `FAUSSE_ALERTE`, le système crée une nouvelle alerte pour la nouvelle détection.
4. **Historique :** chaque détection regroupée conserve sa date et les informations techniques nécessaires à l’analyse.
5. **Critères de similarité :** le regroupement s’appuie sur la nature de l’anomalie, la ressource concernée et les critères techniques définis pour le détecteur.
6. **Traçabilité :** la création d’une alerte et le regroupement d’une détection sont enregistrés dans les journaux techniques.
7. **Protection des données :** les informations conservées ne doivent pas contenir de secrets d’authentification ni de données personnelles inutiles.



**RM-80 : Conservation des alertes de sécurité**

Le système conserve les alertes de sécurité pendant une durée de 90 jours à compter de leur clôture.

Les règles suivantes s’appliquent :

1. **Point de départ :** le délai de conservation commence à la date de clôture de l’alerte, lorsque son statut devient `RESOLUE` ou `FAUSSE_ALERTE`.
2. **Alertes actives :** les alertes ayant le statut `NOUVELLE`, `PRISE_EN_COMPTE` ou `EN_INVESTIGATION` ne sont pas supprimées par cette règle, même si elles restent ouvertes plus de 90 jours.
3. **Suppression automatique :** un processus automatisé supprime les alertes clôturées dont la période de conservation est dépassée.
4. **Traçabilité :** les opérations de purge sont enregistrées dans les journaux techniques.
5. **Protection :** la purge ne doit pas supprimer les alertes encore actives ni compromettre l’intégrité du journal d’audit.
6. **Configuration :** la durée initiale est de 90 jours et peut être modifiée dans la configuration serveur, selon les autorisations prévues.
7. **Cohérence :** la suppression d’une alerte ne doit pas supprimer automatiquement les entrées du journal d’audit associées, lesquelles suivent leur propre politique de conservation définie par RM-73.




**RM-81 : Conservation des alertes liées aux anomalies persistantes**

Une alerte liée à une anomalie d’intégrité du journal d’audit qui demeure présente ne peut pas être supprimée automatiquement tant que l’anomalie n’est pas résolue.

Les règles suivantes s’appliquent :

1. **Détection de la persistance :** le système vérifie si l’anomalie d’intégrité associée à une alerte clôturée est toujours présente.
2. **Suspension de la purge :** si l’anomalie persiste, la suppression automatique de l’alerte est suspendue, même si les 90 jours prévus par RM-80 sont écoulés.
3. **Résolution vérifiée :** la purge redevient possible uniquement après confirmation technique de la résolution de l’anomalie et expiration de la période de conservation applicable.
4. **Traçabilité :** la suspension et la reprise de la purge sont enregistrées dans les journaux techniques.
5. **Clôture administrative :** le changement de statut d’une alerte ne constitue pas, à lui seul, une preuve de résolution technique.
6. **Protection contre les suppressions :** aucun administrateur ne peut contourner cette règle depuis l’interface ordinaire.
7. **Cohérence :** cette règle complète RM-80 sans modifier la durée normale de conservation des autres alertes de sécurité.




**RM-82 : Validation de la résolution d’une anomalie d’intégrité**

Une anomalie d’intégrité du journal d’audit est considérée comme résolue uniquement lorsque les conditions suivantes sont réunies :

1. **Investigation humaine :** le `SUPER_ADMIN` examine l’incident, documente les actions correctives réalisées et demande sa validation.
2. **Contrôle technique :** le système exécute une vérification d’intégrité du journal concerné.
3. **Résultat obligatoire :** le contrôle doit réussir avant que la résolution puisse être confirmée.
4. **Échec du contrôle :** si le contrôle échoue ou ne peut pas être exécuté, l’incident reste ouvert et sa clôture définitive est refusée.
5. **Traçabilité :** le système conserve l’identité du `SUPER_ADMIN`, la date de sa demande, le résultat du contrôle technique et la date de confirmation de résolution.
6. **Protection contre les contournements :** aucune modification directe du statut depuis l’interface ne peut remplacer le contrôle technique obligatoire.
7. **Reprise de la conservation normale :** une fois la résolution confirmée, la période de conservation prévue par RM-80 peut s’appliquer à l’alerte concernée.




**RM-83 : Échec du contrôle d’intégrité lors d’une résolution**

Lorsqu’un contrôle d’intégrité échoue pendant une tentative de résolution d’un incident, le système applique les règles suivantes :

1. **Maintien de l’alerte :** l’alerte reste ouverte et ne peut pas passer au statut `RESOLUE`.
2. **Notification :** le système envoie une notification au `SUPER_ADMIN` pour signaler l’échec du contrôle.
3. **Traçabilité :** la tentative de résolution échouée est enregistrée dans le journal d’audit, avec la date, l’identifiant de l’administrateur à l’origine de la demande, le résultat du contrôle et la référence de l’incident.
4. **Protection de l’intégrité :** l’événement est ajouté selon le mécanisme de chaîne cryptographique défini par RM-74 et RM-75. Si cette chaîne ne peut pas être mise à jour de manière fiable, l’événement est conservé dans un mécanisme technique de secours protégé et l’anomalie est signalée.
5. **Nouvelle tentative :** le `SUPER_ADMIN` peut demander un nouveau contrôle après investigation ou correction du problème.
6. **Absence de clôture automatique :** aucun délai écoulé ni aucune répétition des tentatives ne permet de clôturer automatiquement l’incident.
7. **Protection contre les doublons :** les notifications répétées pour un même incident sont regroupées selon les mécanismes prévus par RM-76 et RM-79.



**RM-84 : Journal de secours et réintégration des événements d’audit**

Lorsque le journal d’audit principal est indisponible ou que son intégrité ne peut pas être garantie, le système utilise un mécanisme de secours afin de préserver la traçabilité des événements sensibles.

1. **Journal de secours :** les événements qui ne peuvent pas être enregistrés de manière fiable dans le journal principal sont conservés dans un journal technique distinct, protégé contre les accès et modifications non autorisés.
2. **Informations conservées :** chaque événement comprend un identifiant unique, sa date, la nature de l’action, l’acteur concerné si disponible, le résultat et la référence de l’incident associé.
3. **Protection :** le journal de secours ne contient aucun mot de passe, secret 2FA ou jeton de session.
4. **Détection du rétablissement :** le système vérifie que le journal principal peut de nouveau recevoir des événements et que son intégrité a été contrôlée.
5. **Réintégration :** après rétablissement confirmé, les événements en attente sont transférés dans le journal d’audit principal selon une procédure contrôlée.
6. **Traçabilité croisée :** chaque événement transféré conserve son identifiant d’origine et une référence vers son enregistrement dans le journal de secours.
7. **Prévention des doublons :** les identifiants uniques permettent d’éviter la création de plusieurs entrées principales pour un même événement.
8. **Conservation :** les événements en attente ne sont pas supprimés avant confirmation de leur transfert réussi et de leur vérifiabilité.
9. **Échec du transfert :** en cas d’échec, l’événement reste dans le journal de secours et une alerte technique est générée.
10. **Contrôle d’accès :** seul le personnel technique autorisé peut accéder au mécanisme de secours. Les actions sensibles réalisées sur ce mécanisme doivent elles-mêmes être tracées lorsque cela est possible.



**RM-85 : Stockage séparé du journal de secours**

Le système doit conserver les événements d’audit qui ne peuvent pas être enregistrés de manière fiable dans le journal principal dans un stockage séparé de la base PostgreSQL principale.

Les règles suivantes s’appliquent :

1. **Séparation du stockage :** le journal de secours est hébergé dans un stockage distinct de la base de données principale.
2. **Permissions distinctes :** les accès au journal de secours utilisent des identifiants et des autorisations distincts de ceux de l’application principale.
3. **Protection des événements :** les événements enregistrés doivent être protégés contre les modifications et suppressions non autorisées.
4. **Disponibilité :** le mécanisme de secours doit pouvoir fonctionner lorsque la base principale est indisponible ou que son intégrité ne peut pas être garantie.
5. **Traçabilité croisée :** chaque événement possède un identifiant unique permettant de le relier à son éventuelle entrée dans le journal principal après réintégration, conformément à RM-84.
6. **Réintégration contrôlée :** le transfert vers le journal principal ne commence qu’après vérification de son intégrité et confirmation de sa disponibilité.
7. **Surveillance :** les erreurs d’écriture, d’accès ou de transfert dans le stockage de secours génèrent une alerte technique.
8. **Confidentialité :** le stockage de secours ne contient pas de mots de passe, de secrets 2FA ou de jetons de session.
9. **Accès restreint :** seules les personnes et les procédures techniques autorisées peuvent consulter ou administrer ce stockage.
10. **Indépendance :** une panne du stockage de secours ne doit jamais être présentée comme une sauvegarde réussie ni comme un enregistrement d’audit garanti.




**RM-86 : Service dédié de stockage du journal de secours**

Le système utilise un service dédié au stockage des événements d’audit de secours. Ce service est hébergé séparément de l’application principale et de sa base PostgreSQL.

Les règles suivantes s’appliquent :

1. **Service indépendant :** le stockage de secours est assuré par un service distinct de l’application principale.
2. **Communication sécurisée :** les échanges entre l’application et le service utilisent un canal sécurisé et une authentification adaptée.
3. **Contrôle d’accès :** seuls les composants et les opérateurs autorisés peuvent écrire ou consulter les événements.
4. **Intégrité :** les événements sont protégés contre les modifications et suppressions non autorisées.
5. **Identifiants uniques :** chaque événement possède un identifiant stable permettant d’éviter les doublons lors de sa réintégration dans le journal principal.
6. **Gestion des indisponibilités :** les erreurs d’accès au service sont signalées et déclenchent une procédure de secours adaptée.
7. **Surveillance :** le système surveille la disponibilité du service et les échecs d’écriture ou de transfert.
8. **Confidentialité :** aucun mot de passe, secret 2FA ou jeton de session ne doit être stocké dans les événements.
9. **Réintégration :** les événements sont transférés vers le journal principal uniquement après vérification de l’intégrité de ce dernier, conformément à RM-84.
10. **Configuration :** le service et ses paramètres de sécurité sont configurés côté serveur. Ils ne sont pas modifiables par un administrateur ordinaire depuis l’interface publique.




**RM-87 : Indisponibilité du service de stockage de secours**

Lorsque le service dédié au stockage du journal de secours est indisponible, le système applique une procédure de continuité afin de limiter la perte d’événements sensibles.

1. **File locale de secours :** les événements qui ne peuvent pas être transmis sont placés dans une file locale chiffrée, avec des permissions d’accès restrictives.
2. **Identifiant unique :** chaque événement possède un identifiant stable afin d’éviter les doublons lors de sa transmission ultérieure.
3. **Tentatives de transmission :** le système réessaie automatiquement d’envoyer les événements selon une politique de nouvelle tentative avec délais progressifs.
4. **Alerte d’indisponibilité :** si l’indisponibilité dépasse un seuil configurable, le système déclenche une alerte de sécurité.
5. **Rétablissement :** lorsque le service redevient disponible, les événements en attente sont transmis et leur réception est confirmée.
6. **Suppression locale :** un événement ne peut être supprimé de la file locale qu’après confirmation de sa réception par le service distant.
7. **Protection des données :** la file ne contient aucun mot de passe, secret 2FA ou jeton de session.
8. **Échec prolongé :** si la file locale atteint sa capacité maximale, le système ne supprime pas silencieusement les événements en attente. Il déclenche une alerte critique et applique la politique de sécurité prévue pour les événements impossibles à conserver.
9. **Traçabilité :** les tentatives d’envoi, les échecs et les confirmations sont enregistrés lorsque cela est possible.
10. **Configuration :** les délais de nouvelle tentative, la capacité maximale de la file et le seuil d’alerte sont configurables côté serveur.



**RM-88 : Seuil d’alerte du service de secours**

Le système doit surveiller la disponibilité du service dédié au stockage du journal de secours.

1. **Détection :** le système détecte l’indisponibilité du service à partir des échecs de connexion ou d’écriture.
2. **Seuil d’alerte :** si l’indisponibilité persiste pendant plus de 5 minutes consécutives, une alerte de sécurité est déclenchée.
3. **Notification :** l’alerte est enregistrée et une notification est envoyée au `SUPER_ADMIN`, conformément aux mécanismes définis par RM-76.
4. **Interface d’administration :** l’alerte est visible dans l’interface d’administration et reste identifiable jusqu’à sa prise en compte.
5. **Reprise :** lorsque le service redevient disponible, le système reprend la transmission des événements en attente selon RM-87.
6. **Réinitialisation du compteur :** une disponibilité rétablie et confirmée met fin à l’épisode d’indisponibilité. Une nouvelle interruption ouvre un nouvel épisode.
7. **Traçabilité :** les heures de début, de détection du seuil et de rétablissement sont conservées dans les journaux techniques.
8. **Configuration :** le seuil initial est fixé à 5 minutes et peut être modifié dans la configuration serveur par une personne autorisée.


**RM-89 : Capacité maximale de la file locale de secours**

Le système utilise une file locale chiffrée pour conserver temporairement les événements d’audit qui ne peuvent pas être transmis au service de stockage de secours.

1. **Capacité maximale :** la taille totale des événements en attente ne doit pas dépasser 50 Mo.
2. **Contrôle de capacité :** le système vérifie l’espace disponible avant d’ajouter un nouvel événement à la file.
3. **Transmission prioritaire :** dès que le service distant est disponible, le système transmet les événements en attente selon la politique définie par RM-87.
4. **Libération d’espace :** un événement n’est retiré de la file locale qu’après confirmation de sa réception par le service distant.
5. **Seuil atteint :** si la file atteint sa capacité maximale, le système déclenche une alerte critique et applique la politique de sécurité prévue pour les événements impossibles à conserver.
6. **Absence de suppression silencieuse :** le système ne supprime jamais automatiquement des événements encore en attente dans le seul but de libérer de l’espace.
7. **Protection :** la file reste chiffrée et accessible uniquement aux composants autorisés.
8. **Configuration :** la limite initiale est de 50 Mo et peut être modifiée par une personne autorisée dans la configuration serveur.




**RM-90 : Saturation de la file locale de secours**

Lorsque la file locale chiffrée atteint sa capacité maximale de 50 Mo définie par RM-89 et que le service distant demeure indisponible, le système applique une politique de sécurité restrictive.

1. **Détection de saturation :** le système détecte lorsque la file atteint sa capacité maximale ou ne dispose plus de suffisamment d’espace pour enregistrer un nouvel événement.
2. **Maintien des opérations ordinaires :** les fonctions ordinaires de l’application de navigation continuent de fonctionner lorsqu’elles ne dépendent pas du mécanisme d’audit indisponible.
3. **Blocage des actions sensibles :** les actions administratives sensibles nécessitant une entrée d’audit fiable sont temporairement bloquées.
4. **Information :** le `SUPER_ADMIN` reçoit une alerte critique indiquant que la file est saturée et que certaines actions administratives sont suspendues.
5. **Absence de contournement :** aucun administrateur ne peut désactiver cette restriction depuis l’interface ordinaire.
6. **Rétablissement :** les actions suspendues peuvent reprendre lorsque le système dispose de nouveau d’une capacité suffisante pour enregistrer les événements et que le mécanisme d’audit fonctionne de manière fiable.
7. **Préservation des événements :** les événements en attente ne sont pas supprimés pour libérer de l’espace.
8. **Traçabilité :** le début de la saturation, les restrictions appliquées et le rétablissement sont enregistrés dès qu’un mécanisme de journalisation fiable est disponible.
9. **Périmètre :** cette restriction concerne les opérations administratives sensibles. Elle ne doit pas interrompre automatiquement les fonctions ordinaires de navigation des conducteurs.



**RM-91 : Périmètre des actions administratives bloquées**

Lorsque la file locale de secours atteint sa capacité maximale et que le mécanisme d’audit ne peut plus garantir l’enregistrement fiable des événements, le système bloque les actions administratives sensibles.

Les opérations suivantes sont temporairement interdites :

1. **Gestion des comptes administrateurs :** création, désactivation et modification des comptes.
2. **Gestion des rôles :** attribution ou modification des rôles et des privilèges.
3. **Configuration de sécurité :** modification des paramètres sensibles de sécurité.
4. **Gestion des incidents :** clôture des alertes et incidents de sécurité.
5. **Autres opérations sensibles :** toute opération administrative nécessitant une traçabilité fiable et susceptible de modifier l’état du système ou ses protections.

Les opérations suivantes restent autorisées :

- Consultation et filtrage des retours utilisateurs.
- Consultation des alertes et incidents de sécurité.
- Consultation des informations nécessaires au diagnostic, dans les limites des autorisations de chaque rôle.

**Règles complémentaires :**

- Les restrictions sont appliquées côté serveur.
- L’interface indique clairement lorsqu’une opération est temporairement indisponible pour des raisons de sécurité.
- Les restrictions sont levées uniquement lorsque le mécanisme d’audit fonctionne de nouveau de manière fiable et que la file dispose d’une capacité suffisante.
- Aucun administrateur ne peut contourner ces restrictions depuis l’interface ordinaire.



**RM-92 : Conditions de rétablissement des actions administratives sensibles**

Après une saturation de la file locale de secours, le système ne réautorise les actions administratives sensibles que lorsque les conditions suivantes sont toutes satisfaites :

1. **Disponibilité du service distant :** le service dédié au stockage des journaux est accessible et accepte de nouvelles écritures.
2. **Transmission complète :** tous les événements conservés dans la file locale de secours ont été transmis.
3. **Confirmation de réception :** le service distant a confirmé la réception de chaque événement en attente.
4. **Vérification d’intégrité :** le journal d’audit principal a fait l’objet d’un contrôle d’intégrité réussi.
5. **Cohérence des événements :** les identifiants uniques permettent de vérifier que les événements transférés sont conservés sans doublons ni omissions détectées.
6. **Levée des restrictions :** les actions administratives sensibles sont réautorisées uniquement après validation de l’ensemble des conditions précédentes.
7. **Échec d’une condition :** si une condition n’est pas satisfaite ou si son résultat est inconnu, les restrictions sont maintenues.
8. **Traçabilité :** le résultat des contrôles et la levée des restrictions sont enregistrés dans les journaux disponibles.
9. **Information :** le `SUPER_ADMIN` est informé du rétablissement ou du maintien des restrictions.



**RM-93 : Notification du rétablissement des actions sensibles**

Lorsque toutes les conditions de rétablissement définies par RM-92 sont satisfaites, le système informe le `SUPER_ADMIN` et trace la levée des restrictions.

1. **Notification dans l’interface :** une notification indique que les actions administratives sensibles sont de nouveau autorisées.
2. **Notification par courriel :** un courriel est envoyé au `SUPER_ADMIN` configuré pour recevoir les alertes de sécurité.
3. **Événement d’audit :** le système enregistre le rétablissement dans le journal d’audit principal, avec la date, le résultat des vérifications et la référence de l’incident de saturation.
4. **Conditions préalables :** ces notifications de rétablissement ne sont déclenchées qu’après confirmation de la transmission des événements en attente et vérification réussie de l’intégrité du journal principal.
5. **Échec de notification :** si le courriel ne peut pas être envoyé, le système conserve l’information à transmettre et réessaie selon une politique contrôlée.
6. **Traçabilité :** les tentatives et résultats d’envoi sont enregistrés dans les journaux techniques.
7. **Absence de faux succès :** le système ne doit pas annoncer le rétablissement tant que les conditions de RM-92 ne sont pas satisfaites.


**RM-94 : Historique des blocages administratifs**

Le système conserve un historique synthétique des épisodes durant lesquels les actions administratives sensibles sont bloquées en raison de l’indisponibilité ou de la saturation du mécanisme d’audit.

Chaque épisode contient au minimum :

1. **Identifiant :** un identifiant unique de l’épisode.
2. **Début du blocage :** la date et l’heure auxquelles les restrictions ont été activées.
3. **Cause :** la cause technique du blocage, notamment la saturation de la file locale ou l’indisponibilité du mécanisme de secours.
4. **Fin du blocage :** la date et l’heure du rétablissement, lorsqu’il a eu lieu.
5. **Résultat :** l’état final de l’épisode, par exemple `RETABLI` ou `EN_COURS`.
6. **Durée :** la durée totale du blocage lorsqu’elle peut être calculée.

**Règles de conservation et de protection :**

- L’historique est conservé pendant 90 jours à compter de la fin de chaque épisode.
- Les épisodes encore en cours ne sont pas supprimés par cette règle.
- Les entrées expirées sont supprimées automatiquement.
- L’historique ne contient ni mot de passe, ni secret 2FA, ni jeton de session.
- Les événements détaillés restent soumis aux règles de conservation des journaux correspondants.
- Les opérations de création, de consultation privilégiée et de purge sont protégées et tracées lorsque le mécanisme d’audit le permet.


**RM-95 : Accès à l’historique des blocages administratifs**

Le système contrôle l’accès à l’historique des blocages administratifs selon le rôle de l’administrateur.

1. **Consultation du résumé :** les rôles `ADMIN` et `SUPER_ADMIN` peuvent consulter les dates, les durées, les causes générales et les états des épisodes de blocage.
2. **Accès aux détails techniques :** seul le `SUPER_ADMIN` peut consulter les informations techniques détaillées permettant d’analyser les incidents.
3. **Restriction des données :** le résumé destiné aux `ADMIN` ne doit pas révéler de secrets, de données d’authentification ni de détails techniques susceptibles de faciliter une attaque.
4. **Autorisation côté serveur :** chaque demande est contrôlée côté serveur. Masquer des informations dans l’interface ne suffit pas à garantir leur protection.
5. **Traçabilité :** les accès aux détails techniques sont enregistrés dans le journal d’audit lorsqu’il est opérationnel.
6. **Indisponibilité de l’audit :** si l’enregistrement d’un accès privilégié ne peut pas être garanti, l’accès aux détails techniques est suspendu jusqu’au rétablissement d’un mécanisme de traçabilité fiable.
7. **Absence de modification :** la consultation de l’historique ne permet pas de modifier ou supprimer ses entrées depuis l’interface ordinaire.




**RM-96 : Export de l’historique des blocages administratifs**

Le système permet aux administrateurs d’exporter au format CSV le résumé de l’historique des blocages administratifs.

1. **Accès :** les rôles `ADMIN` et `SUPER_ADMIN` peuvent exporter le résumé.
2. **Format :** le fichier est généré au format CSV, avec un encodage adapté aux caractères accentués.
3. **Données incluses :** identifiant de l’épisode, date et heure de début, cause générale, date et heure de rétablissement si disponible, état final et durée du blocage si calculable.
4. **Données exclues :** aucun secret d’authentification, jeton de session, détail technique sensible ou donnée personnelle inutile ne doit être inclus.
5. **Périmètre :** seuls les épisodes encore conservés conformément à RM-94 peuvent être exportés.
6. **Traçabilité :** chaque export est enregistré dans le journal d’audit avec l’identité de l’administrateur, la date et l’heure, le périmètre exporté et le résultat de l’opération.
7. **Protection du fichier :** les données sont échappées correctement pour éviter les injections de formules CSV. L’export ne doit pas exposer de données au-delà des autorisations du demandeur.
8. **Indisponibilité de l’audit :** l’export est suspendu si son exécution ne peut pas être tracée de manière fiable.
9. **Absence d’export détaillé :** aucun export des détails techniques n’est proposé dans le cadre de cette règle.



**RM-97 : Période couverte par l’export CSV**

Le système autorise l’export CSV de l’ensemble des épisodes de blocage administratif encore conservés conformément à RM-94.

1. **Période maximale :** l’export couvre les épisodes conservés au cours des 90 derniers jours.
2. **Absence de restriction supplémentaire :** aucune limite de 7 ou 30 jours n’est imposée à la période sélectionnée.
3. **Filtres facultatifs :** l’administrateur peut limiter l’export à une période plus courte ou à une cause générale particulière.
4. **Respect des autorisations :** les données exportées correspondent exclusivement au résumé accessible au rôle de l’administrateur, conformément à RM-95.
5. **Cohérence temporelle :** les dates et heures sont présentées de manière cohérente, avec le fuseau horaire clairement indiqué.
6. **Traçabilité :** chaque export respecte les exigences d’enregistrement définies par RM-96.
7. **Respect de la conservation :** aucun épisode déjà expiré ne peut être réintroduit dans l’export.



### RM-98 : Filtrage de l’historique des épisodes de blocage

L’interface d’administration doit permettre de filtrer l’historique des épisodes de blocage selon deux critères :

- **Cause générale** : indisponibilité du service de stockage des journaux, saturation de la file locale, échec de transmission ou autre cause identifiée.
- **État de l’épisode** : en cours ou terminé.

Les filtres peuvent être combinés. En l’absence de filtre, tous les épisodes encore conservés doivent être affichés.

Les droits de consultation définis dans RM-95 restent applicables : tous les administrateurs peuvent consulter le résumé, tandis que seuls les `SUPER_ADMIN` peuvent consulter les détails techniques.



### RM-99 : Tri de l’historique des épisodes de blocage

L’historique des épisodes de blocage doit être trié par défaut selon la date de début, du plus récent au plus ancien.

L’interface doit permettre à l’administrateur d’inverser l’ordre de tri afin d’afficher les épisodes du plus ancien au plus récent.

Le changement de tri ne doit pas modifier les données enregistrées ni les filtres actifs.



### RM-100 : Pagination de l’historique des épisodes de blocage

L’historique des épisodes de blocage doit être présenté avec une pagination classique.

- Chaque page affiche au maximum 20 épisodes.
- L’administrateur peut naviguer vers la page précédente ou suivante.
- L’interface indique la page actuelle et le nombre total d’épisodes disponibles.
- Les filtres et l’ordre de tri définis dans RM-98 et RM-99 doivent être conservés lors du changement de page.
- Si les filtres sont modifiés, l’affichage revient à la première page.



### RM-101 : Consultation du détail d’un épisode de blocage

L’interface d’administration doit permettre de consulter une fiche détaillée pour chaque épisode de blocage sélectionné dans l’historique.

La fiche doit présenter :

- L’identifiant de l’épisode.
- La cause générale du blocage.
- La date et l’heure de début.
- La date et l’heure de fin, si l’épisode est terminé.
- La durée de l’épisode, si elle est disponible.
- L’état actuel de l’épisode.
- Les informations techniques associées à l’épisode, lorsqu’elles sont disponibles.

Les règles d’accès suivantes doivent être appliquées :

- `ADMIN` : accès uniquement aux informations résumées et non sensibles.
- `SUPER_ADMIN` : accès aux informations résumées et aux détails techniques.

Le serveur doit vérifier les permissions avant de transmettre les informations. Un administrateur ne doit jamais pouvoir obtenir des détails techniques en contournant les restrictions de l’interface.




### RM-102 : Chronologie des événements d’un épisode de blocage

La fiche détaillée d’un épisode de blocage doit présenter une chronologie des événements importants associés à cet épisode.

Cette chronologie peut notamment contenir :

- Le début de l’indisponibilité du service de stockage des journaux.
- La détection du problème.
- Le déclenchement de l’alerte.
- La saturation éventuelle de la file locale.
- Le début de la reprise du service.
- La retransmission des événements en attente.
- La vérification de l’intégrité du journal principal.
- Le rétablissement complet du service.

Chaque événement doit comporter, lorsque ces informations sont disponibles :
- Sa date et son heure.
- Sa nature.
- Son résultat ou son état.

Les événements doivent être présentés dans l’ordre chronologique, du plus ancien au plus récent.

Les droits définis dans RM-95 et RM-101 restent applicables : les détails techniques ne sont accessibles qu’au `SUPER_ADMIN`.




### RM-103 : Notes internes sur les épisodes de blocage

Le `SUPER_ADMIN` doit pouvoir ajouter des notes internes à un épisode de blocage afin de documenter ses investigations et ses observations.

Chaque note doit contenir :
- Un identifiant unique.
- Le contenu de la note.
- La date et l’heure de création.
- L’identifiant du `SUPER_ADMIN` auteur.

Les règles suivantes s’appliquent :
- Seul le `SUPER_ADMIN` peut ajouter des notes.
- Les notes sont consultables par les administrateurs autorisés selon leurs permissions.
- Une note ne doit jamais modifier les événements techniques ou les données originales de l’épisode.
- Chaque ajout de note doit être enregistré dans le journal d’audit.
- Les notes doivent respecter les règles de sécurité et de conservation des données administratives.



### RM-104 : Immutabilité des notes internes

Une note interne associée à un épisode de blocage ne peut être ni modifiée ni supprimée après sa création.

En cas d’erreur ou de correction :
- Le `SUPER_ADMIN` doit ajouter une nouvelle note.
- La nouvelle note peut faire référence à la note qu’elle corrige.
- La note originale doit rester consultable.
- La date, l’auteur et le contenu initial doivent être préservés.

Toute nouvelle note doit être enregistrée dans le journal d’audit conformément aux règles de traçabilité.



### RM-105 : Marquage des notes internes importantes

Le `SUPER_ADMIN` peut marquer une note interne comme importante afin de faciliter son identification et sa consultation.

Les règles suivantes s’appliquent :

- Une note peut être marquée comme importante dès sa création.
- Une note peut être marquée comme importante ultérieurement.
- Le statut d’importance peut être retiré ou réactivé par le `SUPER_ADMIN`.
- Le marquage ne modifie pas le contenu de la note.
- Chaque changement du statut d’importance doit être enregistré dans le journal d’audit.
- L’interface doit distinguer visuellement les notes importantes des autres notes.


### RM-106 : Filtrage des notes internes

La fiche détaillée d’un épisode de blocage doit permettre au `SUPER_ADMIN` de filtrer les notes internes selon leur importance.

Deux catégories doivent être disponibles :
- **Toutes les notes** : afficher toutes les notes associées à l’épisode.
- **Notes importantes** : afficher uniquement les notes marquées comme importantes.

Par défaut, toutes les notes sont affichées dans l’ordre chronologique, de la plus ancienne à la plus récente.

Le filtrage ne doit modifier ni le contenu ni l’ordre chronologique des notes enregistrées.



### RM-107 : Réponses liées aux notes internes

Le `SUPER_ADMIN` doit pouvoir créer une nouvelle note en réponse à une note interne existante.

Les règles suivantes s’appliquent :

- Une réponse constitue une nouvelle note indépendante.
- Elle doit conserver une référence vers la note à laquelle elle répond.
- Elle possède son propre identifiant, son contenu, sa date de création et son auteur.
- Plusieurs réponses peuvent être associées à une même note.
- Les notes et leurs réponses doivent être présentées sous forme de fil chronologique.
- Une réponse ne doit jamais modifier la note originale.
- Les règles d’immutabilité définies dans RM-104 restent applicables.
- Chaque création de réponse doit être enregistrée dans le journal d’audit.



### RM-108 : Limitation des niveaux de réponses aux notes internes

Les réponses aux notes internes doivent être limitées à un seul niveau.

Les règles suivantes s’appliquent :

- Une note principale peut recevoir plusieurs réponses.
- Une réponse doit être directement liée à une note principale.
- Une réponse ne peut pas recevoir elle-même de réponse.
- Les réponses doivent être affichées sous leur note principale.
- Les notes principales et leurs réponses doivent respecter l’ordre chronologique.
- Cette limitation ne doit pas empêcher la création de nouvelles notes principales indépendantes.


### RM-109 : Recherche textuelle dans les notes internes

La fiche détaillée d’un épisode de blocage doit permettre au `SUPER_ADMIN` d’effectuer une recherche textuelle dans les notes internes et leurs réponses.

Les règles suivantes s’appliquent :

- La recherche porte sur le contenu des notes et des réponses associées à l’épisode consulté.
- La recherche s’effectue à partir de mots-clés saisis par le `SUPER_ADMIN`.
- Les résultats doivent identifier les notes correspondantes et leur position dans le fil de discussion.
- Les notes importantes doivent conserver leur distinction visuelle dans les résultats.
- La recherche ne doit jamais modifier les notes enregistrées.
- Les permissions définies dans RM-95 et RM-101 restent applicables.


### RM-110 : Vue globale des notes internes

L’interface d’administration doit proposer au `SUPER_ADMIN` une vue globale regroupant les notes internes et leurs réponses associées à tous les épisodes de blocage encore conservés.

Les règles suivantes s’appliquent :

- Chaque note doit être associée à l’épisode de blocage auquel elle appartient.
- La vue globale doit afficher la date de création, l’auteur, le contenu de la note et son importance.
- Chaque note doit fournir un accès à la fiche détaillée de son épisode.
- Les réponses doivent rester rattachées à leur note principale.
- Le `SUPER_ADMIN` doit pouvoir retrouver le contexte d’une note en ouvrant l’épisode correspondant.
- Les filtres par importance et la recherche textuelle définis dans RM-106 et RM-109 doivent être disponibles dans cette vue.
- Les permissions définies dans RM-95 et RM-101 restent applicables.



### RM-111 : Filtrage des notes par administrateur auteur

La vue globale des notes internes doit permettre au `SUPER_ADMIN` de filtrer les notes selon l’administrateur qui les a créées.

Les règles suivantes s’appliquent :

- Le filtre doit proposer les administrateurs ayant créé au moins une note conservée.
- Une note doit être associée à son auteur initial.
- Les réponses doivent également être filtrables selon leur propre auteur.
- Le filtre par auteur peut être combiné avec la recherche textuelle et le filtre par importance.
- En l’absence de filtre, toutes les notes conservées sont affichées.
- Le filtrage ne doit modifier aucune donnée enregistrée.


### RM-112 : Filtrage des notes par période de création

La vue globale des notes internes doit permettre au `SUPER_ADMIN` de filtrer les notes selon leur date de création.

Les règles suivantes s’appliquent :

- L’administrateur peut définir une date de début et une date de fin.
- Les notes créées pendant la période sélectionnée sont affichées.
- Les bornes de la période sont inclusives.
- La date de création de chaque réponse est utilisée indépendamment de celle de sa note principale.
- Le filtre par période peut être combiné avec les filtres par auteur et par importance ainsi qu’avec la recherche textuelle.
- Si aucune période n’est définie, toutes les notes encore conservées sont affichées.



### RM-113 : Absence d’exportation des notes internes

Dans le MVP, les notes internes et leurs réponses doivent être consultables uniquement depuis l’interface d’administration.

Les règles suivantes s’appliquent :

- Aucune fonctionnalité d’exportation des notes au format CSV ou PDF ne doit être disponible.
- La vue globale et les fiches détaillées restent les seuls espaces de consultation des notes.
- Les restrictions d’accès définies dans RM-95 et RM-101 doivent être respectées.
- Cette limitation n’empêche pas l’ajout ultérieur d’une fonctionnalité d’exportation dans une version future.



### RM-114 : Absence de notification lors de l’ajout d’une note

L’ajout d’une note interne ou d’une réponse à une note ne doit déclencher aucune notification automatique dans l’interface d’administration ni par courrier électronique.

Les administrateurs autorisés peuvent consulter les nouvelles notes depuis la fiche de l’épisode ou la vue globale des notes.

Cette règle n’empêche pas l’enregistrement de chaque création dans le journal d’audit.



### RM-115 : Compteur des notes internes par épisode

L’historique des épisodes de blocage doit afficher le nombre total de notes internes et de réponses associées à chaque épisode.

Les règles suivantes s’appliquent :

- Le compteur inclut les notes principales et leurs réponses.
- Le compteur est mis à jour après chaque création de note ou de réponse.
- Un épisode sans note affiche la valeur zéro.
- Le compteur ne doit pas révéler le contenu des notes aux administrateurs qui ne disposent pas des permissions nécessaires.
- Le calcul du compteur doit respecter les règles de conservation des données.


### RM-116 : Indicateur des notes importantes par épisode

L’historique des épisodes de blocage doit afficher un indicateur visuel lorsqu’un épisode contient au moins une note interne marquée comme importante.

Les règles suivantes s’appliquent :

- L’indicateur apparaît dès qu’au moins une note importante est associée à l’épisode.
- Il disparaît lorsqu’aucune note importante ne subsiste.
- Les notes principales et leurs réponses sont prises en compte.
- L’indicateur ne doit révéler aucune information technique protégée.
- Il doit rester visible indépendamment des filtres appliqués à l’historique, dès lors que l’épisode est affiché.


### RM-117 : Historique du statut d’importance des notes internes

Le système doit conserver l’historique des changements du statut d’importance de chaque note interne.

Pour chaque changement, les informations suivantes doivent être enregistrées :

- L’ancien statut d’importance.
- Le nouveau statut d’importance.
- La date et l’heure du changement.
- L’identifiant du `SUPER_ADMIN` ayant effectué le changement.

Les règles suivantes s’appliquent :

- L’historique doit être consultable depuis la fiche détaillée de la note.
- Les changements doivent être présentés dans l’ordre chronologique.
- Les entrées de cet historique ne peuvent être ni modifiées ni supprimées depuis l’interface.
- Chaque changement doit également être enregistré dans le journal d’audit.
- Seul le `SUPER_ADMIN` peut consulter cet historique détaillé.


### RM-118 : Absence de journalisation des consultations ordinaires des notes

Le système ne doit pas enregistrer les consultations ordinaires des notes internes dans le journal d’audit.

Les règles suivantes s’appliquent :

- L’ouverture d’une note ou d’une réponse ne génère aucun événement d’audit.
- La création d’une note ou d’une réponse reste journalisée conformément aux RM-103 et RM-107.
- Les changements du statut d’importance restent journalisés conformément aux RM-105 et RM-117.
- Les autres opérations sensibles restent soumises aux règles générales du journal d’audit.


### RM-119 : Absence de limite du nombre de notes internes

Le système ne doit pas imposer de limite spécifique au nombre de notes internes et de réponses pouvant être associées à un épisode de blocage.

Les règles suivantes s’appliquent :

- Le `SUPER_ADMIN` peut créer autant de notes et de réponses que nécessaire.
- Chaque création doit respecter les règles de validation, de traçabilité et d’immutabilité.
- Les contraintes générales de capacité de stockage et de performance du système restent applicables.



### RM-120 : Notes internes exclusivement textuelles

Dans le MVP, les notes internes et leurs réponses doivent contenir uniquement du texte.

Les règles suivantes s’appliquent :

- Aucune pièce jointe ne peut être ajoutée à une note.
- Les captures d’écran, documents et fichiers de diagnostic ne sont pas pris en charge.
- Le contenu doit être soumis aux règles de validation et de sécurité applicables.
- Cette limitation pourra être réévaluée dans une version future.


### RM-121 : Longueur maximale des notes internes

Le contenu de chaque note interne et de chaque réponse doit être limité à 5 000 caractères.

Les règles suivantes s’appliquent :

- La limite est appliquée individuellement à chaque note et réponse.
- Le serveur doit vérifier cette limite avant l’enregistrement.
- Une saisie dépassant la limite doit être refusée avec un message explicatif.
- L’interface doit afficher un compteur de caractères.
- Les espaces et les caractères spéciaux sont comptabilisés.
- Une note vide ou contenant uniquement des espaces ne peut pas être enregistrée.


### RM-122 : Mise en forme légère des notes internes

L’éditeur des notes internes et de leurs réponses doit proposer les fonctionnalités de mise en forme suivantes :

- **Gras** pour mettre en évidence les informations importantes.
- *Italique* pour distinguer certaines observations.
- Listes à puces pour organiser les informations.

Les règles suivantes s’appliquent :

- Aucune autre fonctionnalité de mise en forme n’est nécessaire dans le MVP.
- Le contenu mis en forme reste soumis à la limite de 5 000 caractères définie dans RM-121.
- Le serveur doit nettoyer et valider le contenu avant son enregistrement afin d’éviter l’injection de contenu malveillant.
- La mise en forme doit être conservée lors de la consultation des notes.
- Les règles d’immutabilité définies dans RM-104 restent applicables.


### RM-123 : Prévisualisation des notes internes

L’éditeur des notes internes et de leurs réponses doit proposer une fonctionnalité de prévisualisation avant l’enregistrement.

Les règles suivantes s’appliquent :

- Le `SUPER_ADMIN` peut afficher un aperçu du contenu mis en forme.
- L’aperçu doit reproduire le rendu final de la note.
- L’administrateur peut revenir à l’édition avant l’enregistrement.
- La prévisualisation ne doit déclencher aucune création de note ni aucun événement d’audit.
- Le contenu doit toujours être validé et nettoyé côté serveur lors de son enregistrement.
- La prévisualisation ne modifie pas les règles d’immutabilité définies dans RM-104.


### RM-124 : Enregistrement direct des notes internes

L’enregistrement d’une note interne ou d’une réponse doit être effectué directement après l’action du `SUPER_ADMIN` sur le bouton « Enregistrer ».

Les règles suivantes s’appliquent :

- Aucun dialogue de confirmation supplémentaire ne doit être affiché.
- La prévisualisation définie dans RM-123 reste facultative.
- Le serveur doit valider le contenu avant son enregistrement.
- En cas d’échec, le système doit informer l’administrateur et préserver son contenu en cours de rédaction lorsque cela est techniquement possible.
- Un événement d’audit doit être créé uniquement après l’enregistrement réussi.


### RM-125 : Absence de brouillons pour les notes internes

Dans le MVP, le système ne doit pas proposer de fonctionnalité permettant d’enregistrer une note interne ou une réponse sous forme de brouillon.

Les règles suivantes s’appliquent :

- Une note est créée définitivement après validation et enregistrement réussi par le serveur.
- Une note enregistrée ne peut être ni modifiée ni supprimée.
- Une correction nécessite la création d’une nouvelle note, conformément à RM-104.
- Le contenu non enregistré reste uniquement dans l’éditeur et ne constitue pas une donnée persistante.
- Aucun statut « BROUILLON » ou équivalent n’est nécessaire pour les notes internes.


### RM-126 : Date de dernière activité d’un épisode de blocage

L’historique des épisodes de blocage doit afficher la date et l’heure de la dernière activité associée à chaque épisode.

Cette date est actualisée lorsqu’un événement significatif est enregistré, notamment :

- La détection d’un nouvel événement technique.
- Le déclenchement ou la mise à jour d’une alerte.
- Une évolution de l’état de l’épisode.
- Une création de note interne ou de réponse.
- Un changement du statut d’importance d’une note.

Les règles suivantes s’appliquent :

- La date de dernière activité doit être calculée à partir des événements effectivement enregistrés.
- Une simple consultation d’une note ne constitue pas une activité.
- L’heure affichée doit respecter le fuseau horaire défini pour l’interface d’administration.
- Cette information ne doit pas modifier la date de début ni la date de fin de l’épisode.



### RM-127 : Tri des épisodes par date de dernière activité

L’historique des épisodes de blocage doit proposer deux critères de tri :

- **Date de début** : tri selon la date de début de l’épisode, conformément à RM-99.
- **Dernière activité** : tri selon la date de la dernière activité enregistrée, conformément à RM-126.

Les règles suivantes s’appliquent :

- Chaque critère permet un tri du plus récent au plus ancien et inversement.
- Le tri par date de début reste le critère par défaut.
- Le changement de critère de tri ne doit pas supprimer les filtres actifs.
- La pagination définie dans RM-100 doit rester fonctionnelle.



### RM-128 : Indicateur visuel de l’état des épisodes

L’historique des épisodes de blocage doit distinguer visuellement les épisodes actifs des épisodes terminés.

Les règles suivantes s’appliquent :

- Un épisode actif doit disposer d’un indicateur visuel spécifique.
- Un épisode terminé doit disposer d’un indicateur visuel distinct.
- L’indicateur doit rester cohérent avec l’état réel de l’épisode.
- L’indicateur ne doit pas remplacer l’information textuelle sur l’état.
- La distinction visuelle doit être accessible et ne pas reposer uniquement sur la couleur.



### RM-129 : Absence de fonctionnalité d’épinglage des épisodes

Dans le MVP, le système ne doit pas permettre aux administrateurs d’épingler ou de désépingler manuellement des épisodes de blocage.

Les épisodes doivent être consultés et retrouvés à l’aide des mécanismes de recherche, de filtrage et de tri définis dans les règles précédentes.

Aucune propriété supplémentaire liée à l’épinglage n’est nécessaire dans le modèle de données.



### RM-130 : Clôture assistée des épisodes de blocage

La clôture d’un épisode de blocage nécessite une validation du `SUPER_ADMIN` après vérification des conditions techniques de rétablissement.

Les règles suivantes s’appliquent :

- Le système détecte automatiquement le rétablissement du service concerné.
- Le système vérifie que les événements en attente ont été transmis et confirmés.
- Le système vérifie l’intégrité du journal d’audit principal.
- Lorsque toutes les conditions sont satisfaites, l’épisode passe à l’état « EN_ATTENTE_DE_CLOTURE ».
- Le `SUPER_ADMIN` peut alors examiner les résultats et confirmer la clôture.
- La confirmation doit être enregistrée dans le journal d’audit.
- Si une vérification échoue ou si le service redevient indisponible, la clôture est bloquée.
- Seul le `SUPER_ADMIN` peut confirmer la clôture.


### RM-131 : Refus de clôture d’un épisode de blocage

Le `SUPER_ADMIN` doit pouvoir refuser la clôture proposée par le système.

Les règles suivantes s’appliquent :

- Le refus nécessite une justification obligatoire.
- La justification doit être enregistrée avec la date, l’heure et l’identifiant du `SUPER_ADMIN`.
- L’épisode conserve son état ouvert.
- Le refus est enregistré dans le journal d’audit.
- Le système doit conserver les résultats des vérifications techniques précédentes.
- Une nouvelle proposition de clôture peut être présentée lorsque les conditions de rétablissement sont toujours satisfaites.
- Le refus ne doit pas modifier ni supprimer les événements techniques déjà enregistrés.


### RM-132 : Nouvelle vérification après un refus de clôture

Après le refus d’une clôture par le `SUPER_ADMIN`, le système doit effectuer une nouvelle vérification complète de l’intégrité avant toute nouvelle proposition de clôture.

Les règles suivantes s’appliquent :

- Une vérification complète doit être exécutée après chaque refus.
- Les résultats de la vérification précédente ne peuvent pas être réutilisés pour justifier une nouvelle proposition.
- Si la nouvelle vérification échoue ou ne peut pas être effectuée, l’épisode reste ouvert.
- Si la vérification réussit et que toutes les autres conditions de rétablissement sont satisfaites, le système peut proposer une nouvelle clôture.
- Chaque nouvelle vérification doit être horodatée et ses résultats conservés.
- Les événements de vérification doivent respecter les règles de traçabilité et d’intégrité du journal d’audit.


### RM-133 : Absence de limite des refus de clôture

Le système ne doit imposer aucune limite au nombre de refus de clôture pouvant être effectués par le `SUPER_ADMIN` pour un même épisode de blocage.

Les règles suivantes s’appliquent :

- Le `SUPER_ADMIN` peut refuser plusieurs propositions de clôture successives.
- Chaque refus doit comporter une justification obligatoire.
- Chaque refus doit être enregistré dans le journal d’audit.
- Chaque refus entraîne une nouvelle vérification complète conformément à RM-132.
- Aucune clôture ne peut être imposée automatiquement en raison du nombre de refus précédents.


### RM-134 : Historique des décisions de clôture

La fiche détaillée d’un épisode de blocage doit présenter une chronologie dédiée aux décisions de clôture.

Cette chronologie doit notamment contenir :

- La date et l’heure de chaque proposition de clôture.
- Le résultat des vérifications techniques associées.
- La décision du `SUPER_ADMIN` : confirmation ou refus.
- L’identifiant du `SUPER_ADMIN` ayant pris la décision.
- La justification obligatoire en cas de refus.
- La date et l’heure de chaque nouvelle vérification effectuée après un refus.

Les règles suivantes s’appliquent :

- Les événements sont présentés dans l’ordre chronologique.
- Les décisions précédentes ne peuvent être ni modifiées ni supprimées.
- Chaque décision doit également être enregistrée dans le journal d’audit.
- La consultation de cet historique respecte les permissions définies pour les informations techniques.



### RM-135 : Compteur des tentatives de clôture

La fiche détaillée d’un épisode de blocage doit afficher un compteur récapitulatif des opérations de clôture.

Ce compteur doit distinguer :

- Le nombre total de propositions de clôture.
- Le nombre de confirmations.
- Le nombre de refus.

Les règles suivantes s’appliquent :

- Les compteurs sont mis à jour après chaque décision enregistrée.
- Les valeurs doivent correspondre à l’historique des décisions défini dans RM-134.
- Les compteurs sont calculés à partir des événements enregistrés et ne constituent pas une source de données indépendante.
- La consultation des compteurs respecte les permissions d’accès aux informations de l’épisode.


### RM-136 : Absence de création automatique de notes lors d’un refus de clôture

Le refus d’une proposition de clôture ne doit pas entraîner la création automatique d’une note interne.

Les règles suivantes s’appliquent :

- La justification obligatoire du refus est conservée dans l’historique des décisions de clôture conformément à RM-134.
- Cette justification est également enregistrée dans le journal d’audit.
- Aucune note interne ne doit être créée automatiquement.
- Le `SUPER_ADMIN` conserve la possibilité d’ajouter manuellement une note conformément aux règles RM-103 à RM-125.
- La justification du refus et les notes internes restent deux données distinctes.


### RM-137 : Statistiques globales des décisions de clôture

L’interface d’administration doit proposer au `SUPER_ADMIN` un récapitulatif statistique des décisions de clôture sur une période donnée.

Les indicateurs suivants doivent être disponibles :

- Nombre de propositions de clôture confirmées.
- Nombre de propositions de clôture refusées.
- Nombre moyen de tentatives de clôture par épisode.

Les règles suivantes s’appliquent :

- Le `SUPER_ADMIN` peut sélectionner une période d’analyse.
- Les statistiques doivent être calculées à partir des historiques de décisions enregistrés.
- Les résultats doivent respecter la période sélectionnée.
- Les statistiques ne doivent pas modifier les données des épisodes.
- Seul le `SUPER_ADMIN` peut accéder à ce tableau statistique.



### RM-138 : Comparaison statistique entre deux périodes

Le tableau statistique des décisions de clôture doit permettre au `SUPER_ADMIN` de comparer les résultats de deux périodes distinctes.

Les règles suivantes s’appliquent :

- L’administrateur peut sélectionner une première période et une seconde période.
- Les périodes peuvent avoir des durées différentes.
- Le système doit présenter les indicateurs de chaque période côte à côte.
- Les indicateurs comparés sont :
  - Nombre de propositions de clôture confirmées.
  - Nombre de propositions de clôture refusées.
  - Nombre moyen de tentatives de clôture par épisode.
- Le système peut afficher les écarts absolus entre les deux périodes.
- Les calculs doivent être réalisés à partir des historiques de décisions conservés.
- Seul le `SUPER_ADMIN` peut accéder à cette fonctionnalité.


### RM-139 : Visualisation graphique des statistiques de clôture

Le tableau statistique des décisions de clôture doit proposer des représentations graphiques permettant d’analyser les résultats et de comparer les périodes.

Les règles suivantes s’appliquent :

- Les graphiques doivent représenter le nombre de propositions confirmées et refusées.
- Ils doivent permettre de comparer les résultats des deux périodes sélectionnées.
- Le nombre moyen de tentatives de clôture doit également être présenté.
- Les valeurs numériques doivent rester consultables en complément des graphiques.
- Les graphiques doivent être actualisés lorsque la période d’analyse change.
- Les données présentées doivent provenir des historiques de décisions conservés.
- Seul le `SUPER_ADMIN` peut accéder à ces statistiques.




### RM-140 : Filtrage des statistiques par cause de blocage

Le tableau statistique des décisions de clôture doit permettre au `SUPER_ADMIN` de filtrer les résultats selon la cause générale des épisodes de blocage.

Les règles suivantes s’appliquent :

- Les statistiques peuvent être consultées globalement ou pour une cause particulière.
- Les causes disponibles doivent correspondre aux catégories définies dans RM-98.
- Le filtre par cause peut être combiné avec la sélection et la comparaison de deux périodes définies dans RM-137 et RM-138.
- Les graphiques et les indicateurs numériques doivent être actualisés selon les filtres appliqués.
- Les statistiques doivent être calculées à partir des données réellement enregistrées.
- Seul le `SUPER_ADMIN` peut accéder à cette fonctionnalité.



### RM-141 : Absence de statistiques par administrateur

Dans le MVP, le tableau statistique des décisions de clôture ne doit pas permettre de filtrer ou de comparer les résultats selon l’administrateur ayant confirmé ou refusé une clôture.

Les règles suivantes s’appliquent :

- Les statistiques restent globales ou filtrées par cause de blocage.
- Les comparaisons individuelles entre administrateurs ne sont pas prises en charge.
- Les identifiants des administrateurs restent conservés dans les historiques de décisions pour assurer la traçabilité.
- Cette limitation ne modifie pas les règles d’audit et de consultation des épisodes.


### RM-142 : Calcul du taux de refus de clôture

Le tableau statistique des décisions de clôture doit afficher le taux de refus parmi l’ensemble des décisions de clôture enregistrées.

La formule utilisée est :

\[
TauxRefus = \frac{NombreRefus}{NombreRefus + NombreConfirmations} \times 100
\]

Les règles suivantes s’appliquent :

- Le taux est calculé pour chaque période sélectionnée.
- Il peut être calculé globalement ou selon la cause de blocage.
- Il doit être présenté en pourcentage.
- Lorsque aucune décision n’est enregistrée pendant la période, le taux doit être indiqué comme indisponible plutôt que comme 0 %.
- Le taux doit être actualisé selon les filtres et les périodes sélectionnés.
- Les statistiques doivent être calculées à partir des décisions réellement enregistrées.


### RM-143 : Calcul du taux de confirmation de clôture

Le tableau statistique doit afficher le taux de confirmation en complément du taux de refus défini dans RM-142.

La formule utilisée est :

\[
TauxConfirmation = \frac{NombreConfirmations}{NombreRefus + NombreConfirmations} \times 100
\]

Les règles suivantes s’appliquent :

- Les deux taux sont calculés sur la même base de décisions.
- Leur somme doit être égale à 100 % lorsque des décisions sont disponibles, sous réserve des arrondis d’affichage.
- Ils doivent être calculés pour chaque période sélectionnée.
- Ils doivent respecter les filtres appliqués, notamment celui par cause de blocage.
- Lorsque aucune décision n’est enregistrée, les deux taux sont indiqués comme indisponibles.


### RM-144 : Calcul du délai moyen de décision de clôture

Le tableau statistique doit afficher le délai moyen entre la proposition de clôture d'un épisode et la décision prise par le `SUPER_ADMIN`.

Les règles suivantes s'appliquent :

- Le délai est calculé à partir de la date et de l'heure de chaque proposition et de sa décision correspondante.
- Les décisions de confirmation et de refus sont prises en compte.
- Le délai moyen est calculé pour chaque période sélectionnée.
- Il respecte les filtres appliqués, notamment le filtre par cause de blocage.
- Les propositions sans décision ne sont pas prises en compte dans ce calcul.
- Le résultat est exprimé en durée compréhensible (heures et minutes, ou jours si nécessaire).
- Lorsque aucune décision n'est disponible, le résultat est indiqué comme indisponible.



### RM-145 : Distinction des délais moyens selon le type de décision

Le tableau statistique doit présenter trois indicateurs de délai :

1. **Délai moyen global** : moyenne des délais entre toutes les propositions de clôture et leurs décisions.
2. **Délai moyen de confirmation** : moyenne des délais entre les propositions et les décisions de confirmation.
3. **Délai moyen de refus** : moyenne des délais entre les propositions et les décisions de refus.

Les règles suivantes s'appliquent :

- Chaque délai est calculé uniquement à partir des propositions ayant reçu une décision correspondante.
- Les trois indicateurs respectent les périodes et les filtres sélectionnés.
- Les propositions sans décision sont exclues des calculs.
- Si aucune décision correspondante n'est disponible, l'indicateur concerné est affiché comme indisponible.
- Les durées sont présentées dans un format lisible (heures et minutes, ou jours si nécessaire).
- Les valeurs sont actualisées lorsque les filtres ou les périodes changent.



### RM-146 : Comparaison de l'évolution des délais moyens de décision

Lorsqu'une comparaison entre deux périodes est activée, le tableau statistique doit afficher l'évolution des délais moyens de décision.

Les règles suivantes s'appliquent :

- La comparaison concerne le délai moyen global, le délai moyen de confirmation et le délai moyen de refus.
- Pour chaque indicateur, le système affiche les valeurs des deux périodes.
- Le système calcule la différence absolue entre les deux valeurs, exprimée en durée.
- Le système calcule également la variation relative en pourcentage par rapport à la première période.
- Une diminution du délai est considérée comme une amélioration de la rapidité de décision ; une augmentation est considérée comme une dégradation.
- Si la valeur de référence de la première période est nulle ou indisponible, la variation en pourcentage est indiquée comme indisponible.
- Les résultats respectent les filtres appliqués, notamment le filtre par cause de blocage.



### RM-147 : Représentation graphique des délais moyens de décision

Le tableau statistique doit intégrer une représentation graphique permettant de comparer les délais moyens de décision entre deux périodes.

Les règles suivantes s'appliquent :

- Le graphique présente le délai moyen global, le délai moyen de confirmation et le délai moyen de refus.
- Les valeurs des deux périodes doivent être facilement distinguables.
- Le graphique doit utiliser une unité de temps cohérente pour faciliter la comparaison.
- Les valeurs numériques exactes doivent également être accessibles.
- Le graphique doit être actualisé lorsque les périodes ou les filtres changent.
- Les indicateurs indisponibles ne doivent pas être représentés comme des valeurs nulles.
- Le graphique respecte les filtres appliqués, notamment le filtre par cause de blocage.
- L'accès à ces statistiques reste réservé au `SUPER_ADMIN`.



### RM-148 : Analyse chronologique des délais de décision

Le système doit permettre au `SUPER_ADMIN` de consulter l'évolution des délais moyens de décision sur plusieurs périodes successives.

Les règles suivantes s'appliquent :

- L'analyse peut être effectuée par jour, par semaine ou par mois.
- Le `SUPER_ADMIN` peut définir une période globale d'analyse.
- Le système calcule, pour chaque période, le délai moyen global, le délai moyen de confirmation et le délai moyen de refus.
- Les résultats sont présentés sous forme de graphique chronologique.
- Les valeurs numériques correspondantes doivent également être accessibles.
- Les périodes sans décision correspondante sont indiquées comme indisponibles et non comme des délais nuls.
- Les filtres par cause de blocage restent applicables.
- Le graphique est actualisé lorsque la période, la granularité ou les filtres changent.
- L'accès à cette fonctionnalité est réservé au `SUPER_ADMIN`.



### RM-149 : Comparaison des délais de décision par cause de blocage

Le système doit permettre au `SUPER_ADMIN` de comparer les délais moyens de décision associés à plusieurs causes de blocage.

Les règles suivantes s'appliquent :

- Le `SUPER_ADMIN` peut sélectionner une ou plusieurs causes de blocage.
- Le système calcule, pour chaque cause sélectionnée, le délai moyen global, le délai moyen de confirmation et le délai moyen de refus.
- Les résultats peuvent être présentés sous forme de graphique comparatif.
- Les valeurs numériques doivent également être accessibles.
- La comparaison respecte la période et la granularité sélectionnées.
- Les causes ne disposant d'aucune décision correspondante sont indiquées comme indisponibles.
- Les résultats sont actualisés lorsque les causes ou les périodes sélectionnées changent.
- L'accès à cette fonctionnalité est réservé au `SUPER_ADMIN`.



### RM-150 : Exportation des statistiques de délais de décision

Le système doit permettre au `SUPER_ADMIN` d'exporter les statistiques de délais de décision au format CSV.

Les règles suivantes s'appliquent :

- L'exportation reprend les statistiques correspondant aux périodes, granularités et causes de blocage sélectionnées.
- Le fichier contient les délais moyens globaux, les délais moyens de confirmation et les délais moyens de refus.
- Lorsque deux périodes sont comparées, les différences absolues et relatives sont également incluses.
- Les valeurs indisponibles sont clairement identifiées et ne sont pas remplacées par des valeurs nulles.
- Le fichier doit préciser les périodes analysées et les unités de temps utilisées.
- Le fichier ne doit contenir aucune donnée personnelle ou information sensible sur les administrateurs.
- Le contenu CSV doit être protégé contre les injections de formules.
- Chaque exportation réussie doit être enregistrée dans le journal d'audit.
- Si le service d'audit est indisponible, l'exportation est suspendue conformément aux règles de traçabilité.
- Cette fonctionnalité est exclusivement réservée au `SUPER_ADMIN`.



### RM-151 : Absence d'envoi automatique des statistiques

Dans le MVP, le système ne doit pas proposer de planification ni d'envoi automatique des statistiques de délais de décision par e-mail.

Les règles suivantes s'appliquent :

- Le `SUPER_ADMIN` déclenche manuellement chaque exportation CSV.
- Aucun envoi périodique quotidien, hebdomadaire ou mensuel n'est proposé.
- Aucun mécanisme de planification des exportations n'est nécessaire.
- L'exportation manuelle reste soumise aux règles définies dans RM-150.



### RM-152 : Absence d'historique dédié des exportations

Dans le MVP, le système ne doit pas proposer de page dédiée à l'historique des exportations CSV des statistiques de délais de décision.

Les règles suivantes s'appliquent :

- Les exportations réussies sont enregistrées dans le journal d'audit conformément à RM-150.
- Le journal d'audit constitue l'unique mécanisme de traçabilité des exportations.
- Aucun historique supplémentaire n'est conservé dans une interface dédiée.
- Les droits d'accès et les règles de conservation du journal d'audit restent applicables.



### RM-153 : Absence de statistiques sur les exportations

Dans le MVP, le système ne doit pas proposer de statistiques spécifiques concernant le nombre d'exportations CSV réalisées.

Les règles suivantes s'appliquent :

- Aucun compteur d'exportations n'est affiché dans l'interface d'administration.
- Aucun indicateur statistique dédié aux exportations n'est calculé.
- Les événements d'exportation restent enregistrés dans le journal d'audit conformément aux règles existantes.
- Cette limitation ne modifie pas les fonctionnalités d'exportation définies dans RM-150.




### RM-154 : Interdiction de suppression manuelle des événements d'exportation

Les événements relatifs aux exportations CSV enregistrés dans le journal d'audit ne doivent pas pouvoir être supprimés manuellement par un administrateur.

Les règles suivantes s'appliquent :

- Aucun mécanisme de suppression individuelle des événements d'exportation n'est proposé.
- Les événements restent soumis aux règles d'intégrité et de conservation du journal d'audit.
- Leur suppression éventuelle intervient uniquement dans le cadre du mécanisme automatique de purge défini par les règles de conservation.
- Aucun administrateur ne peut contourner ce mécanisme depuis l'interface d'administration.




### RM-155 : Absence de filtre spécifique aux événements d'exportation

Dans le MVP, le journal d'audit ne doit pas proposer de filtre dédié exclusivement aux événements d'exportation CSV.

Les règles suivantes s'appliquent :

- Les événements d'exportation restent consultables selon les mécanismes généraux de recherche et de filtrage du journal d'audit, lorsqu'ils sont applicables.
- Aucun filtre spécialisé supplémentaire n'est développé.
- Les droits d'accès au journal d'audit et les règles de conservation restent inchangés.



### RM-156 : Détail technique des événements d'exportation

Le journal d'audit doit permettre au `SUPER_ADMIN` de consulter les informations détaillées relatives aux exportations CSV des statistiques de délais de décision.

Les informations suivantes doivent être conservées lorsqu'elles sont disponibles :

- L'identifiant de l'administrateur ayant déclenché l'exportation.
- La date et l'heure de l'opération.
- La période statistique sélectionnée.
- Les causes de blocage sélectionnées comme filtres.
- La granularité de l'analyse.
- Le résultat de l'opération (succès ou échec).
- Les informations techniques minimales permettant de comprendre un éventuel échec.

Les règles suivantes s'appliquent :

- Ces informations sont intégrées à l'événement correspondant dans le journal d'audit.
- Leur consultation détaillée est exclusivement réservée au `SUPER_ADMIN`.
- Aucune donnée personnelle, aucun mot de passe ni jeton de session ne doit être enregistré.
- Les informations restent soumises aux règles d'intégrité et de conservation du journal d'audit.




### RM-157 : Traçabilité des tentatives d'exportation

Le système doit enregistrer dans le journal d'audit toutes les tentatives d'exportation CSV des statistiques de délais de décision.

Les règles suivantes s'appliquent :

- Les exportations réussies et échouées doivent être enregistrées.
- Chaque événement doit préciser le résultat de l'opération.
- En cas d'échec, les informations techniques disponibles permettant d'en comprendre la cause doivent être conservées.
- Les événements doivent respecter les exigences de sécurité et de confidentialité définies dans RM-156.
- Les tentatives d'exportation restent soumises aux règles d'intégrité, d'accès et de conservation du journal d'audit.
- Un échec d'exportation ne doit pas être présenté comme une opération réussie.



### RM-158 : Exportation en l'absence de données statistiques

Le système doit autoriser l'exportation CSV des statistiques de délais de décision même lorsqu'aucune décision de clôture exploitable n'est disponible pour les critères sélectionnés.

Les règles suivantes s'appliquent :

- Le fichier CSV doit contenir les en-têtes correspondant à la structure habituelle de l'exportation.
- Les champs statistiques sans données doivent être laissés vides ou indiqués comme indisponibles.
- Le fichier doit clairement signaler l'absence de données exploitables.
- Les périodes et les filtres sélectionnés doivent être conservés dans les informations d'exportation.
- L'opération doit être enregistrée dans le journal d'audit comme une exportation réussie si le fichier est correctement généré.
- Les règles de sécurité et de protection contre les injections de formules restent applicables.



### RM-159 : Avertissement en cas de faible volume de données

Avant l'exportation des statistiques de délais de décision, le système doit vérifier le nombre de décisions de clôture exploitables correspondant aux critères sélectionnés.

Les règles suivantes s'appliquent :

- Un seuil minimal de décisions doit être configurable.
- Lorsque le nombre de décisions est inférieur à ce seuil, un avertissement est affiché au `SUPER_ADMIN`.
- L'avertissement indique le nombre de décisions disponibles et précise que les résultats statistiques peuvent être peu représentatifs.
- L'avertissement ne bloque pas l'exportation.
- Le `SUPER_ADMIN` peut poursuivre ou annuler l'opération.
- Le seuil et le nombre de décisions disponibles doivent être pris en compte dans les informations d'audit de l'exportation.
- Cette vérification respecte les périodes et les filtres sélectionnés.



### RM-160 : Seuil minimal de décisions pour les avertissements statistiques

Le système doit utiliser un seuil minimal de 10 décisions de clôture exploitables pour déclencher l'avertissement défini dans RM-159.

Les règles suivantes s'appliquent :

- Le seuil par défaut est fixé à 10 décisions.
- Le seuil doit être configurable par le `SUPER_ADMIN`.
- Si le nombre de décisions disponibles est inférieur à 10, un avertissement est affiché avant l'exportation.
- Si le nombre de décisions est supérieur ou égal à 10, aucun avertissement lié au faible volume de données n'est nécessaire.
- La modification du seuil doit être enregistrée dans le journal d'audit.
- Le seuil configuré doit être appliqué aux statistiques correspondant aux périodes et filtres sélectionnés.
- Cette fonctionnalité ne bloque jamais l'exportation CSV.


### Clarification RM-C01 : Priorité du retrait du consentement statistique

Le retrait du consentement à la collecte statistique GPS doit entraîner immédiatement :

- L'arrêt de toute nouvelle collecte statistique.
- La suppression des observations GPS brutes locales associées à l'installation.
- La suppression des observations en attente de transmission.
- La demande de suppression des observations brutes déjà enregistrées sur le serveur.
- L'interdiction de reprendre automatiquement la collecte tant qu'un nouveau consentement explicite n'a pas été donné.

Les statistiques agrégées déjà constituées restent soumises à leur politique propre de conservation, sous réserve qu'elles ne permettent pas de réidentifier le conducteur.

Cette règle ne supprime pas les données nécessaires au fonctionnement de la navigation ni l'historique local des trajets.



### Clarification RM-C01 : Indépendance entre navigation GPS et collecte statistique

Le retrait du consentement à la collecte statistique GPS ne doit pas empêcher le conducteur d'utiliser les fonctionnalités de navigation GPS.

Les règles suivantes s'appliquent :

- La navigation GPS continue de fonctionner tant que la permission de localisation Android est accordée et que les conditions techniques le permettent.
- Toute collecte d'observations destinée aux statistiques de trafic est immédiatement arrêtée.
- Les observations GPS brutes locales et celles en attente de transmission sont supprimées.
- Les observations brutes déjà enregistrées sur le serveur font l'objet d'une demande de suppression.
- Aucune collecte statistique ne reprend sans un nouveau consentement explicite.
- Les fonctionnalités de navigation ne doivent pas être désactivées du seul fait du retrait du consentement statistique.
- Les statistiques agrégées déjà constituées restent soumises à leur politique de conservation, sous réserve de ne pas permettre la réidentification du conducteur.



### Clarification RM-C02 : Suppression intégrale des observations GPS brutes

Lorsqu'un conducteur retire son consentement à la collecte statistique GPS, le système doit supprimer toutes les observations GPS brutes associées à son installation.

Les règles suivantes s'appliquent :

- La suppression concerne les observations non traitées, en attente de transmission et déjà traitées.
- Les observations présentes sur le serveur doivent également être supprimées.
- Les observations en attente dans les files locales doivent être supprimées.
- Les statistiques de trafic agrégées déjà calculées ne sont pas supprimées automatiquement.
- Les données agrégées conservées ne doivent pas permettre de retrouver l'identité ou les déplacements individuels du conducteur.
- La suppression doit être exécutée sans attendre la date normale d'expiration des observations.
- Le système doit vérifier que la suppression a été correctement effectuée et signaler tout échec technique.
- Aucune nouvelle observation statistique ne peut être créée sans un nouveau consentement explicite.


### Clarification RM-C03 : Suppression différée des observations en cas d'indisponibilité du serveur

Lorsque le conducteur retire son consentement alors que le serveur est inaccessible, le système doit appliquer immédiatement les mesures locales de suppression et différer la suppression des données serveur.

Les règles suivantes s'appliquent :

- Toutes les observations GPS brutes locales sont immédiatement supprimées.
- Les observations en attente de transmission sont supprimées.
- Une demande de suppression serveur est enregistrée dans une file locale sécurisée.
- Cette demande contient uniquement les informations techniques nécessaires pour identifier les données à supprimer.
- La demande est transmise automatiquement lorsque la connexion au serveur est rétablie.
- Le système conserve l'état de la demande jusqu'à réception d'une confirmation du serveur.
- Les tentatives de transmission échouées sont renouvelées automatiquement selon une stratégie de reprise progressive.
- Aucune nouvelle collecte statistique n'est autorisée pendant cette période sans nouveau consentement explicite.
- L'utilisateur est informé si la suppression serveur reste en attente.


### Clarification RM-C04 : Priorité des demandes de suppression en attente

Lorsqu'un conducteur accorde à nouveau son consentement à la collecte statistique GPS alors qu'une demande de suppression serveur précédente est encore en attente, le système doit terminer cette demande avant de reprendre la collecte.

Les règles suivantes s'appliquent :

- Le nouveau consentement est enregistré.
- La collecte statistique reste suspendue tant que l'ancienne demande de suppression n'est pas confirmée par le serveur.
- L'application transmet ou renouvelle la demande de suppression en attente.
- La reprise de la collecte intervient uniquement après confirmation de la suppression serveur.
- Les nouvelles observations collectées après la reprise doivent être identifiables comme appartenant à la nouvelle période de consentement.
- Les anciennes observations supprimées ne doivent jamais être restaurées ou réutilisées.
- L'utilisateur est informé que la reprise de la contribution statistique est temporairement en attente.


### Clarification RM-C05 : Information sur l'état des demandes de suppression

L'application ne doit pas proposer d'écran dédié au suivi des demandes de suppression des observations GPS.

Les règles suivantes s'appliquent :

- Lorsqu'une demande est en attente, l'application informe le conducteur que la suppression côté serveur n'est pas encore confirmée.
- Lorsque la suppression est terminée, une notification informe le conducteur de sa réussite.
- En cas d'échec persistant, une notification informe le conducteur que la suppression rencontre un problème.
- Les notifications ne doivent contenir aucune coordonnée GPS ni information personnelle sensible.
- Le système continue automatiquement les tentatives de suppression jusqu'à confirmation ou jusqu'à une intervention technique nécessaire.
- L'état de la demande reste géré en interne, sans écran de suivi accessible au conducteur.



### Clarification RM-C06 : Réessais illimités des demandes de suppression

Le système doit continuer à transmettre automatiquement les demandes de suppression serveur jusqu'à réception d'une confirmation.

Les règles suivantes s'appliquent :

- Aucune durée maximale ne limite les tentatives de suppression.
- Les tentatives utilisent une stratégie de reprise progressive (*exponential backoff*) afin d'éviter de surcharger le serveur.
- Les erreurs temporaires ne doivent pas entraîner l'abandon de la demande.
- Les demandes en attente doivent être conservées de manière persistante et sécurisée.
- Le système doit surveiller les demandes bloquées et signaler les problèmes techniques prolongés aux administrateurs.
- Une demande ne peut être considérée comme terminée qu'après confirmation du serveur.
- La collecte statistique reste suspendue tant que la suppression précédente n'est pas confirmée.


### Clarification RM-C07 : Idempotence des demandes de suppression

Le serveur doit traiter les demandes de suppression de manière idempotente afin de garantir la fiabilité des tentatives automatiques.

Les règles suivantes s'appliquent :

- Chaque demande de suppression possède un identifiant unique.
- Le serveur reconnaît les demandes déjà traitées.
- Si les données concernées ont déjà été supprimées, le serveur retourne une confirmation de réussite.
- La réception répétée d'une demande ne doit pas provoquer d'erreur fonctionnelle.
- Une demande ne doit jamais entraîner la suppression de données appartenant à une autre installation.
- Le client ne considère la suppression comme terminée qu'après réception d'une confirmation explicite du serveur.
- Les résultats des demandes doivent être traçables techniquement sans conserver les observations GPS supprimées.


### Clarification RM-C08 : Conservation d'une session pendant une interruption technique

Une session de navigation doit être conservée lorsqu'une interruption technique empêche temporairement son fonctionnement normal.

Les règles suivantes s'appliquent :

- Une perte de connexion Internet ne termine pas automatiquement la session.
- Une perte temporaire du signal GPS ne termine pas automatiquement la session.
- La session conserve son état et les informations nécessaires à sa restauration.
- La navigation reprend lorsque les permissions, le GPS et les conditions réseau nécessaires sont disponibles.
- Les fonctionnalités dépendant du réseau ou d'une position GPS fiable restent suspendues tant que leurs conditions ne sont pas satisfaites.
- Une interruption technique ne doit jamais être interprétée comme une annulation volontaire du conducteur.
- Seule une action explicite du conducteur ou une condition métier de terminaison définie par le système peut terminer la session.


### Clarification RM-C09 : Expiration des sessions de navigation interrompues

Une session de navigation interrompue doit être conservée temporairement afin de permettre sa restauration, mais ne doit pas rester active indéfiniment.

Les règles suivantes s'appliquent :

- Une session interrompue peut être restaurée pendant une durée maximale de 24 heures.
- Le délai commence à partir de la dernière interruption effective de la session.
- Si le conducteur reprend la navigation avant l'expiration, la session redevient active et le délai d'expiration est réinitialisé pour une éventuelle interruption ultérieure.
- Si le délai de 24 heures est dépassé sans reprise, la session est automatiquement terminée avec le statut approprié.
- Les données locales utilisées exclusivement pour restaurer cette session sont supprimées après sa terminaison.
- L'historique de trajet éventuellement conservé reste soumis aux règles de conservation définies séparément.
- L'expiration ne doit pas être confondue avec une annulation volontaire du conducteur.



### Clarification RM-C10 : Statut distinct pour l'expiration d'une session

Le système doit distinguer une session normalement terminée, une session volontairement annulée et une session automatiquement expirée.

L'énumération `StatutSession` devient :

- `EN_COURS` : session active ou temporairement interrompue, en attente d'une reprise.
- `TERMINEE` : navigation achevée normalement par le conducteur.
- `ANNULEE` : navigation explicitement annulée par le conducteur.
- `EXPIREE` : session automatiquement terminée après 24 heures sans reprise.

Les règles suivantes s'appliquent :

- L'expiration intervient automatiquement après 24 heures d'interruption.
- Le système enregistre la date et l'heure de l'expiration.
- Une session expirée ne peut plus être restaurée.
- Les données nécessaires à sa restauration sont supprimées.
- L'historique du trajet, s'il existe, conserve le statut `EXPIREE`.
- Les statistiques de trajets doivent pouvoir distinguer les sessions expirées des sessions terminées normalement.



### Clarification RM-C11 : Gestion des interruptions techniques simultanées

Le système doit utiliser un délai unique de 24 heures pour déterminer l'expiration d'une session interrompue, indépendamment du nombre de problèmes techniques rencontrés.

Les règles suivantes s'appliquent :

- Le délai commence lors de la première interruption qui empêche la poursuite normale de la navigation.
- La perte simultanée du GPS et d'Internet ne crée pas plusieurs délais.
- L'apparition d'une interruption supplémentaire ne réinitialise pas le délai.
- Le rétablissement partiel d'un service ne réinitialise pas le délai si la navigation ne peut toujours pas reprendre.
- Le délai est réinitialisé uniquement lorsque la navigation reprend effectivement.
- Après 24 heures sans reprise effective, la session passe automatiquement au statut `EXPIREE`.


### Clarification RM-C12 : Reprise effective avec disponibilité partielle des services

Une session de navigation est considérée comme effectivement reprise lorsque les conditions minimales permettant de poursuivre la navigation sont réunies, même si certains services réseau restent indisponibles.

Les règles suivantes s'appliquent :

- Le GPS doit fournir une position suffisamment fiable.
- La navigation doit pouvoir continuer à partir des données locales disponibles.
- L'indisponibilité d'Internet ne doit pas empêcher la reprise si les fonctions essentielles de navigation restent opérationnelles.
- Les fonctionnalités nécessitant une connexion réseau restent suspendues.
- La reprise effective réinitialise le délai d'expiration de 24 heures.
- Le système ne doit pas considérer une simple réapparition du signal GPS comme une reprise si la navigation ne peut pas réellement continuer.


### Clarification RM-C13 : Indisponibilité des données cartographiques locales

Le rétablissement du GPS ne suffit pas à considérer une session comme reprise lorsque les données cartographiques nécessaires au guidage sont indisponibles.

Les règles suivantes s'appliquent :

- Si Internet est indisponible et que les données cartographiques locales sont insuffisantes, la session reste interrompue.
- Le système peut afficher la dernière position GPS fiable si elle reste disponible, en signalant son caractère potentiellement obsolète.
- Aucun guidage d'itinéraire ne doit être présenté comme opérationnel sans les données nécessaires.
- Le délai d'expiration de 24 heures continue de s'écouler.
- La session reprend effectivement lorsque le GPS est fiable et que les données cartographiques nécessaires au guidage sont disponibles.
- La reprise effective réinitialise le délai d'expiration.



### Clarification RM-C14 : Historique des sessions expirées

Lorsqu'une session de navigation expire automatiquement après 24 heures d'interruption, le système doit conserver un résumé du trajet dans l'historique local.

Les informations conservées sont :

- Date et heure de début du trajet.
- Date et heure de fin de la session.
- Durée du trajet, si elle est calculable.
- Distance parcourue, si elle est disponible.
- Statut final `EXPIREE`.

Les règles suivantes s'appliquent :

- Le résumé est enregistré localement dans SQLite.
- Aucun historique détaillé du parcours ni aucune trace GPS brute ne sont conservés.
- Les informations indisponibles ne doivent pas être inventées ou estimées arbitrairement.
- Le résumé respecte la durée de conservation de 30 jours définie par RM-52.
- Le conducteur peut supprimer ce résumé individuellement ou supprimer tout son historique.


### Clarification RM-C15 : Calcul de la durée effective de navigation

La durée enregistrée dans l'historique d'un trajet doit représenter le temps effectif de navigation, sans inclure les périodes d'interruption technique.

Les règles suivantes s'appliquent :

- Le chronométrage commence lorsque la navigation démarre effectivement.
- Le chronométrage est suspendu dès qu'une interruption empêche la poursuite effective de la navigation.
- Le chronométrage reprend lorsque les conditions minimales de navigation sont rétablies.
- Les périodes d'interruption GPS, réseau ou de données cartographiques sont exclues.
- À la terminaison ou à l'expiration de la session, la durée effective est enregistrée.
- Si les données temporelles sont insuffisantes pour calculer cette durée correctement, elle est indiquée comme indisponible plutôt que calculée arbitrairement.


### Clarification RM-C16 : Fermeture de l'application pendant une navigation

La fermeture de l'application pendant une session de navigation active ne doit pas entraîner automatiquement sa terminaison.

Les règles suivantes s'appliquent :

- La session passe en état d'interruption.
- Le délai d'expiration de 24 heures commence à partir de la fermeture effective ou de la détection de l'interruption.
- L'état nécessaire à la restauration est sauvegardé localement conformément à RM-48.
- La durée effective de navigation est suspendue.
- Si le conducteur rouvre l'application et que les conditions nécessaires sont réunies, la navigation peut reprendre.
- Si aucune reprise effective n'intervient dans les 24 heures, la session passe au statut `EXPIREE`.
- Une fermeture forcée par le système d'exploitation doit être traitée comme une interruption, sous réserve des possibilités techniques de restauration.


### Clarification RM-C17 : Conservation du délai lors de la fermeture de l'application

Lorsqu'une session est déjà interrompue avant la fermeture de l'application, le délai d'expiration initial doit être conservé.

Les règles suivantes s'appliquent :

- La fermeture de l'application ne réinitialise pas le délai de 24 heures.
- La date et l'heure de la première interruption sont conservées.
- Les interruptions supplémentaires ne modifient pas cette date.
- La restauration de l'application ne réinitialise pas le délai.
- Seule une reprise effective de la navigation réinitialise le délai.
- Si les 24 heures sont écoulées, la session doit être marquée `EXPIREE` et ne peut plus être restaurée.



### Clarification RM-C18 : Redémarrage du téléphone pendant une session interrompue

Le redémarrage du téléphone pendant une session de navigation interrompue ne doit pas entraîner automatiquement sa terminaison.

Les règles suivantes s'appliquent :

- L'état de la session doit être conservé dans le stockage local persistant.
- La date et l'heure de la première interruption doivent être préservées.
- Le délai d'expiration de 24 heures continue de s'écouler pendant l'arrêt du téléphone.
- Après le redémarrage, l'application peut tenter de restaurer la session.
- La restauration doit vérifier les permissions Android, la disponibilité du GPS et les données cartographiques nécessaires.
- Si les conditions de navigation sont réunies, la session peut reprendre.
- Si les 24 heures sont dépassées, la session passe au statut `EXPIREE` et ne peut plus être restaurée.
- Le redémarrage ne doit jamais réinitialiser le délai d'expiration.


### Clarification RM-C19 : Fiabilité de la mesure du délai d'expiration

Le système doit mesurer le délai d'expiration des sessions interrompues sans dépendre exclusivement de l'horloge système Android.

Les règles suivantes s'appliquent :

- Utiliser une horloge monotone pour mesurer le temps écoulé pendant le fonctionnement de l'appareil.
- Conserver durablement la date et l'heure de la première interruption.
- Après un redémarrage, vérifier la cohérence temporelle à partir des informations disponibles.
- Une modification manuelle de l'heure système ne doit pas permettre de prolonger artificiellement une session.
- En cas d'incohérence temporelle impossible à résoudre de manière fiable, le système doit appliquer une stratégie prudente et ne pas prolonger arbitrairement la session.
- La session ne peut être restaurée après expiration de son délai de 24 heures.


### Clarification RM-C20 : Incertitude temporelle après redémarrage

Lorsque le système ne peut pas déterminer de manière fiable si le délai maximal de 24 heures est dépassé après un redémarrage, il doit considérer la session comme expirée.

Les règles suivantes s'appliquent :

- Le système vérifie les informations temporelles persistées avant toute restauration.
- Si la durée écoulée peut être établie de manière fiable et reste inférieure à 24 heures, la restauration est autorisée.
- Si la durée écoulée est supérieure ou égale à 24 heures, la session passe au statut `EXPIREE`.
- Si les informations temporelles sont incohérentes ou insuffisantes, la session passe au statut `EXPIREE`.
- Une session expirée ne peut pas être restaurée.
- Le résumé du trajet est conservé dans l'historique local conformément aux règles de conservation applicables.

### Clarification RM-C21 : Date effective d'expiration d'une session

La date d'expiration d'une session interrompue doit correspondre au moment théorique où le délai de 24 heures est atteint, et non au moment où l'application détecte cette expiration.

Les règles suivantes s'appliquent :

- L'instant de première interruption constitue le point de départ du délai.
- L'expiration intervient exactement 24 heures après cet instant.
- Si l'application est arrêtée pendant cette période, elle traite l'expiration lors de sa prochaine exécution.
- La date et l'heure enregistrées correspondent à l'instant théorique d'expiration.
- La date de détection de l'expiration peut être conservée séparément à des fins de diagnostic.
- La session ne peut pas être restaurée après son expiration théorique.



### Clarification RM-C22 : Information du conducteur après expiration

Lorsque le conducteur ouvre l'application après l'expiration automatique d'une session de navigation, le système doit l'en informer.

Les règles suivantes s'appliquent :

- Afficher un message indiquant que la session précédente a expiré après 24 heures d'interruption.
- Préciser que la navigation précédente ne peut plus être restaurée.
- Permettre au conducteur de démarrer une nouvelle navigation.
- Ne pas présenter l'expiration comme une annulation volontaire.
- Conserver le résumé de l'ancien trajet dans l'historique local, conformément aux règles RM-51 à RM-56.
- Ne pas afficher ce message à chaque ouverture ultérieure de l'application.




### Clarification RM-C23 : Notification groupée des sessions expirées

Lorsque plusieurs sessions de navigation expirent pendant que l'application est fermée, le système doit regrouper les informations dans un seul message.

Les règles suivantes s'appliquent :

- Afficher une seule notification ou un seul message récapitulatif.
- Indiquer le nombre de sessions expirées.
- Préciser que ces sessions ne peuvent plus être restaurées.
- Les résumés des trajets restent accessibles dans l'historique local.
- Ne pas afficher plusieurs messages successifs pour chaque session expirée.
- Ne pas répéter le récapitulatif après sa consultation ou sa prise en compte.



### Clarification RM-C24 : Suppression indépendante de l'historique et des journaux techniques

La suppression manuelle d'un résumé de trajet doit uniquement concerner l'entrée correspondante dans l'historique local.

Les règles suivantes s'appliquent :

- Supprimer immédiatement le résumé sélectionné.
- Ne pas supprimer les journaux techniques associés à l'application.
- Ne pas modifier les statistiques de trafic agrégées.
- Ne pas supprimer les résumés des autres trajets.
- Ne pas modifier une éventuelle session de navigation active.
- Appliquer les politiques de conservation propres à chaque catégorie de données.
- La suppression de l'historique ne doit pas être interprétée comme une demande de retrait du consentement statistique.




