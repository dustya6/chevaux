# chevaux

Plateforme d'analyse et de pronostic des courses hippiques françaises.

Le dépôt contient deux étages : un collecteur Python qui alimente PostgreSQL avec les
courses de trot françaises (et, en option, toute autre discipline) depuis l'API PMU
TurfInfo, un moteur de pronostic qui en déduit des probabilités de victoire, et une
interface Next.js qui les publie.

Le pronostic est un **classement probabiliste honnête**, pas une promesse de gain : le
modèle est comparé au marché à chaque calcul, et l'interface prévient explicitement quand
l'historique est trop court pour que les probabilités soient calibrées.

## Source des données

La collecte utilise l'API interne du PMU, non documentée publiquement.

| Endpoint | Contenu |
|---|---|
| `GET /rest/client/{version}/programme/{JJMMAAAA}` | réunions, courses, horaires, allocations, arrivée |
| `GET .../programme/{date}/R{n}/C{n}/participants` | partants, chevaux, drivers, entraîneurs, gains, déferrage, cotes |
| `GET .../programme/{date}/R{n}/C{n}/performances-detaillees/pretty` | historique récent de chaque cheval avec réductions kilométriques |

Deux détails qui structurent le collecteur :

- **Le programme d'une date passée contient déjà `ordreArrivee`.** Un appel par jour suffit
  à récupérer les résultats de toutes les courses.
- **L'horizon futur est limité à J+1.** Au-delà, l'API renvoie un corps vide.

Un miroir `offline.turfinfo.api.pmu.fr` est utilisé automatiquement en cas d'échec du primaire.

### Avertissement

Cette API n'est ni documentée ni couverte par une licence de réutilisation. Elle peut
changer de structure sans préavis et son usage commercial n'est pas garanti. Le client
isole la version d'API (`HIPPO_API_VERSION`) et un miroir de repli précisément pour
absorber ce risque. Toute exploitation commerciale doit faire l'objet d'une validation
juridique et, le cas échéant, d'un accord avec le PMU ou LeTROT.

Ce dépôt ne prend aucun enjeu et ne place aucun pari. La prise de paris en ligne est
soumise à une licence de l'Autorité Nationale des Jeux.

## Mise en ligne

Le guide de deploiement sur ton propre serveur (Docker, PostgreSQL, HTTPS automatique,
collecte en boucle) est dans [`deploy/DEPLOY.md`](deploy/DEPLOY.md). Une variante sans serveur
(Vercel et Neon) y est decrite en fin de document.

```bash
cd deploy && cp .env.example .env   # renseigner DOMAIN et POSTGRES_PASSWORD
nano .env
docker compose build && docker compose up -d
```

Le site est publie sur `127.0.0.1` et non sur Internet : un reverse proxy present sur la machine
(Caddy, nginx) expose le domaine, ou le conteneur `proxy` fourni s'en charge via
`docker compose --profile proxy up -d`.

## Installation

```bash
python -m pip install -e ".[dev]"
cp .env.example .env
export DATABASE_URL=postgresql://postgres:postgres@localhost:5432/hippo
hippo init-db
```

## Utilisation

```bash
# une journée de trot français
hippo ingest-day --date 2026-06-02

# tout (galop, obstacle, réunions étrangères)
hippo ingest-day --date 2026-06-02 --all

# rattrapage historique
hippo backfill --start 2026-01-01 --end 2026-06-30

# rattrapage sans l'historique détaillé des chevaux (environ trois fois plus rapide)
hippo backfill --start 2026-01-01 --end 2026-06-30 --no-performances

# résumé et classements
hippo stats --limit 10 --min-departs 20

# géocodage des hippodromes (une seule fois, environ 1 seconde par hippodrome)
hippo geocode

# météo d'archive pour chaque hippodrome et chaque jour de course
hippo meteo

# pronostics de toutes les courses collectées (recalcul complet, idempotent)
hippo pronostics

# même calcul, limité aux courses depuis une date
hippo pronostics --since 2025-01-01
```

`geocode` interroge Nominatim, qui impose une requête par seconde et un agent identifiant : le
client respecte les deux. `meteo` interroge l'archive Open-Meteo, une requête par hippodrome
couvrant toute sa période de courses, pluie des sept jours précédents incluse.

Toutes les commandes acceptent `--dsn` en remplacement de `DATABASE_URL`.

Le client limite son débit (`HIPPO_MIN_INTERVAL`, 0,25 s par défaut) et réessaie chaque
appel (`HIPPO_RETRIES`). Une journée de trot représente environ 1 programme, 20 à 60
courses et deux appels par course : comptez une minute par journée, soit quelques heures
pour une année complète.

## Schéma

| Table | Rôle |
|---|---|
| `hippodromes` | référentiel des hippodromes |
| `reunions` | une réunion = une date + un numéro officiel + un pays |
| `courses` | une course, son allocation, son arrivée, son statut |
| `chevaux` | identité du cheval (père, mère, race, sexe, robe) |
| `partants` | engagement d'un cheval dans une course : driver, entraîneur, gains, déferrage, place, cote |
| `performances` | historique course par course avec réduction kilométrique |
| `meteos` | météo d'archive par hippodrome et par jour : températures, pluie, pluie cumulée sur 7 jours |
| `pronostics` | probabilité de victoire par course et par partant, avec cote, probabilité de marché et écart |

Vues : `v_courses`, `v_trot_france`, `v_meteo_courses`, `v_partants_courses`,
`v_stats_chevaux`, `v_stats_drivers`, `v_stats_entraineurs`, `v_stats_deferrage`,
`v_affinite_meteo_cheval`, `v_pronostics`.

Les colonnes `hippodromes.latitude` et `longitude` proviennent du géocodage Nominatim.
`v_meteo_courses` expose séparément la température PMU (`temperature_c`, source `pmu`) et la
température d'archive (`temperature_archive_c`, source `open-meteo`). Les analyses statistiques
n'utilisent que l'archive, pour que toutes les tranches soient mesurées de la même façon.

### Pièges de données, volontairement gérés

- **Unités hétérogènes.** Les gains (`gainsCarriere`, `gainsAnneeEnCours`) sont en
  **centimes**, d'où les colonnes `*_centimes`. Les allocations (`montantPrix`,
  `allocation`) sont en **euros**, d'où `allocation_eur`. Mélanger les deux produit des
  statistiques fausses d'un facteur 100.
- **Chevaux disqualifiés.** Un cheval disqualifié arrive avec `place = null` et
  `statut_arrivee = 'DISQUALIFIE'`, sans réduction kilométrique. Les vues statistiques
  excluent ces lignes des places, mais l'information reste consultable.
- **Cotes.** `dernierRapportDirect.rapport` est un décimal (3,6) et non un entier.
- **Identité du cheval.** `idCheval` est une clé composite `NOM-PERE-MERE` ; elle sert de
  clé primaire quand elle est fournie, et le nom sert de repli.
- **Réductions kilométriques** stockées en millisecondes par kilomètre (`75400` = 1'15"4/km).
  Elles sont disponibles à deux endroits : `partants.reduction_km_ms` pour la course
  elle-même (renseigné une fois la course courue) et `performances.reduction_km_ms` pour
  l'historique. Les cotes et les temps n'apparaissent qu'après le départ.
- **Non classés.** Un cheval qui ne termine pas compte dans les courses mais pas dans les
  victoires. `v_stats_*` expose une colonne `non_classes` et ne retire plus ces courses du
  dénominateur, ce qui évitait auparavant de gonfler artificiellement les taux.
- **Deux sources de température.** Le PMU donne la météo de la réunion le jour même ; l'archive
  Open-Meteo donne la météo historique. Les mélanger dans une même statistique biaise l'analyse,
  elles restent donc séparées.
- **État du sol estimé.** Il est déduit de la pluie cumulée sur sept jours (sec, humide, très
  humide, détrempé). Ce n'est pas une mesure officielle de pénétromètre et l'interface l'indique.
- **Arrivées avec dead heats.** `ordre_arrivee` est conservé en JSONB pour préserver les
  ex æquo ; `partants.place` reste la source fiable au niveau du cheval.

## Moteur de pronostic

`hippo pronostics` (`src/hippo/model.py`) écrit une ligne par partant dans `pronostics`.

Pour chaque partant sont calculées sept caractéristiques, toutes issues de courses
**antérieures** à celle pronostiquée :

| Caractéristique | Calcul |
|---|---|
| `forme` | moyenne pondérée par la récence des 5 dernières performances, `1 - (place-1)/(partants-1)` |
| `victoires` | taux de victoire en carrière, lissé vers un prior de 10 % (lissage 5) |
| `reduction` | moyenne des réductions kilométriques récentes (plus bas = mieux, signe inversé) |
| `driver` | taux de victoire du driver, lissé de la même façon |
| `entraineur` | taux de victoire de l'entraîneur, lissé |
| `gains` | gains en carrière par course, en centimes |
| `deferrage` | 1 si le cheval est déferré, 0 sinon |

Ces caractéristiques sont standardisées **à l'intérieur de la course** (z-scores, donc
l'opposition est prise en compte), pondérées, puis transformées en probabilités par un softmax.
Les valeurs manquantes valent un score neutre, elles ne sont jamais inventées.

### Absence de fuite temporelle

Le calcul est une **passe chronologique unique** sur toutes les courses : les agrégats d'un
cheval, d'un driver ou d'un entraîneur ne contiennent que les courses strictement antérieures.
Un cheval qui gagne à J n'améliore donc pas sa propre probabilité à J. Un test dédié
(`tests/test_model.py::test_compute_sans_fuite_temporelle`) verrouille cette propriété.

### Calibration, hors échantillon

La température du softmax est ajustée par maximum de vraisemblance sur les **70 % de courses les
plus anciennes**, puis appliquée à toutes les probabilités publiées. Elle amortit la confiance
brute des scores : sans elle, le modèle se trompe avec assurance et fait **pire que le hasard**
quand l'historique est court — défaut constaté en production sur 288 courses,
`modele=2.75` contre `uniforme=2.60`.

L'ajustement est toujours appliqué dès 50 courses, mais le drapeau `calibre` n'est vrai qu'à
partir de 300 courses d'ajustement. En dessous, l'interface affiche un avertissement au lieu de
laisser croire à une probabilité fiable.

### Évaluation

La log loss est mesurée sur les **30 % de courses les plus récentes**, jamais sur celles qui ont
servi à ajuster la température, et elle est comparée à deux références :

```
pronostics: 294 courses, 3966 partants, 289 courses avec resultat
  temperature=12.4 ajustee sur 201 courses (non calibre (historique insuffisant))
  log-loss sur 87 courses hors ajustement : modele=2.58 marche=1.94 uniforme=2.60
```

- `marche` : la probabilité implicite des cotes PMU, normalisée.
- `uniforme` : la même chance pour tous les partants, `log(nb_partants)`.

Le modèle doit rester **sous** `uniforme`, sinon il n'apporte rien et il faut le corriger, pas le
publier. Il reste presque toujours au-dessus de `marche` : les cotes agrègent toute l'information
disponible, y compris celle que ces sept caractéristiques ignorent.

### Ce que vaut la colonne « écart »

`valeur = probabilite - proba_marche` mesure un désaccord avec le marché, pas une opportunité.
Mesuré sur une année complète de trot français (7 322 courses, 2 184 courses d'évaluation hors
ajustement), en prenant à chaque course le cheval au plus grand écart :

| Sélection | Gagnants | Proba annoncée | Proba du marché | Retour sur mises |
|---|---|---|---|---|
| plus grand écart | 8,7 % | 19,2 % | 7,6 % | −9,9 % |
| écart ≥ 5 points | 8,8 % | 19,8 % | 7,7 % | −13,5 % |
| écart ≥ 10 points | 9,2 % | 24,8 % | 8,8 % | −19,6 % |
| favori du modèle | 22,5 % | — | — | −1,5 % |
| favori du marché | 31,7 % | — | — | −11,3 % |

Conclusion : **le modèle surestime systématiquement les chevaux sur lesquels il contredit les
cotes**, et l'erreur s'aggrave à mesure que l'écart grandit. Plus l'écart est fort, moins il faut
le suivre. L'interface présente donc ces chevaux comme un diagnostic du modèle (« désaccords avec
le marché »), sans badge d'opportunité, et le dit explicitement dans la fiche course.

### Qui va gagner : le classement suit les cotes

Puisque le marché est plus juste que le modèle, la question « qui va gagner » se tranche avec les
cotes. Mesuré sur les 2 184 courses d'évaluation : le favori des cotes gagne **31,7 %** du temps,
celui du modèle **22,5 %**.

Faut-il combiner les deux ? Un mélange log-linéaire `p ∝ p_modele^w · p_marche^(1-w)` a été ajusté
sur les 5 095 courses d'ajustement : le poids optimal du modèle est **w = 0,00**. Le modèle
n'apporte donc aucune information marginale sur les cotes pour désigner un vainqueur, et un mélange
dégraderait le résultat. L'accueil et la fiche course classent donc les chevaux par probabilité
implicite des cotes, présentée comme telle, et le modèle reste affiché en colonne secondaire.

Sur la même année, la log loss hors ajustement est de **2,32 pour le modèle, 2,01 pour le marché et
2,58 pour le hasard** : le modèle récupère environ 45 % de l'avance du marché sur le hasard, contre
19 % sur les trois premiers mois de collecte. L'historique par cheval compte donc beaucoup.

## Interface web

```bash
cd web
npm install
npm run dev          # developpement sur http://localhost:3000
npm run build && npm start
```

| Route | Contenu |
|---|---|
| `/` | courses du jour, favori par course, écarts modèle / marché |
| `/courses/{id}` | fiche course : pronostic complet, partants, météo et état du sol |
| `/chevaux/{id}` | fiche cheval : statistiques, historique, affinité météo |
| `/recherche` | recherche d'un cheval par nom |
| `/classements` | meilleurs chevaux, drivers, entraîneurs, impact du déferrage |
| `/admin` | emplacement de la future console d'administration |

Les pages sont rendues à la demande (`force-dynamic`) et interrogent PostgreSQL via
`DATABASE_URL` ; la base doit donc être joignable pour que le site réponde.

### Photos et identité visuelle

Le site présente deux photographies de trot attelé, sous licence libre, comme illustration
décorative : crédits complets dans [`web/public/photos/CREDITS.md`](web/public/photos/CREDITS.md).
Aucune source ne publie de photo par cheval, donc **aucune photo n'est associée à un cheval
nommé** : chaque cheval est identifié par une pastille portant ses initiales et une couleur
stable tirée de son nom. Les pictogrammes (tête de cheval, fer à cheval, météo) sont dessinés
en SVG dans `web/src/components/pictos.tsx` : aucune dépendance ni requête externe.


## Tests

```bash
python -m pytest          # collecte et schéma
cd web && npm run build   # interface
```

Les tests de bout en bout ont besoin d'un PostgreSQL. Ils utilisent `HIPPO_TEST_DSN` si
la variable est définie, sinon démarrent une instance éphémère via `pgserver`, sinon sont
ignorés. Les fixtures de `tests/fixtures/` sont de vraies réponses de l'API, tronquées.

## Validation de référence

Collecte réelle sur trois jours de trot français (2 au 4 juin 2026) :

```
courses=48 trot_france=48 partants=601 performances=2864 jours=3
performances avec réduction kilométrique=1667
courses avec arrivée définitive=48
```

## Suite

1. Ampleur historique : plusieurs années de collecte, seule façon d'atteindre le seuil de
   calibration et de rendre les tranches météo interprétables.
2. Enrichissement du modèle : fraîcheur, changement de driver, distance et qualité d'opposition,
   corde, poids du corps, puis comparaison systématique à la version courante sur la log loss.
3. Fiabilité par tranche : histogramme de calibration (probabilité annoncée vs fréquence observée).
4. Console d'administration (suivi du collecteur, relance de rattrapage, corrections, utilisateurs).
5. Rafraîchissement rapproché des cotes avant le départ, pour que l'écart modèle / marché reste
   juste jusqu'à l'heure de course.
6. Extension au galop et aux réunions étrangères (`--all` les collecte déjà).
