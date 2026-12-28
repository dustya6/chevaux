# chevaux

Socle de données pour une plateforme d'analyse des courses hippiques françaises.
Ce dépôt contient **uniquement la couche de collecte et de stockage** : il alimente
PostgreSQL avec les courses de trot françaises (et, en option, toute autre discipline)
à partir de l'API PMU TurfInfo, puis expose des vues statistiques.

L'interface web et la console d'administration viendront dans des livraisons ultérieures.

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
```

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

Vues : `v_courses`, `v_trot_france`, `v_partants_courses`, `v_stats_chevaux`,
`v_stats_drivers`, `v_stats_entraineurs`, `v_stats_deferrage`.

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
- **Arrivées avec dead heats.** `ordre_arrivee` est conservé en JSONB pour préserver les
  ex æquo ; `partants.place` reste la source fiable au niveau du cheval.

## Interface web

L'interface se trouve dans `web/` (Next.js 16, App Router, TypeScript). Elle lit la même base
PostgreSQL que le collecteur : le Python collecte, le web affiche.

```bash
cd web
npm install
export DATABASE_URL=postgresql://postgres:postgres@localhost:5432/hippo
npm run dev          # developpement sur http://localhost:3000
npm run build && npm start
```

| Page | Contenu |
|---|---|
| `/` | courses du jour par réunion, météo de chaque hippodrome, arrivées, choix de la date |
| `/courses/[id]` | partants, cotes, déferrage, réductions kilométriques, arrivée officielle, conditions |
| `/chevaux/[id]` | identité, statistiques, courses collectées et historique élargi fourni par le PMU |
| `/recherche?q=` | recherche d'un cheval par son nom |
| `/classements` | chevaux, drivers et entraîneurs les plus performants, impact du déferrage |
| `/admin` | emplacement de la future console d'administration |

Toutes les pages sont rendues à la demande (`force-dynamic`) : le build ne nécessite pas de base
de données, ce qui permet à la CI de vérifier l'application sans infrastructure.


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

1. Métadonnées météo historiques : géocodage des hippodromes et archive Open-Meteo, pour croiser
   température et résultats.
2. Indices de performance : forme pondérée, réduction kilométrique normalisée, indice de terrain
   construit sur les précipitations des jours précédents.
3. Moteur de pronostic : probabilités calibrées par course et écart avec la cote du marché.
4. Console d'administration (suivi du collecteur, relance de rattrapage, corrections, utilisateurs).
5. Mise à jour planifiée : collecte quotidienne puis rafraîchissement rapproché des cotes et de la météo.
6. Extension au galop et aux réunions étrangères (`--all` les collecte déjà).
