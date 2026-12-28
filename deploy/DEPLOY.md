# Mettre la plateforme en ligne sur ton serveur

Tu as un serveur : tout tourne dessus, en quatre conteneurs, sans dépendre d'un service externe.

## Ce qu'il te faut

- Un serveur Linux (Debian ou Ubuntu) avec **Docker** et **Docker Compose**.
- **1 Go de RAM minimum**, 2 Go pour être à l'aise : la compilation du site est gourmande.
- Ton nom de domaine, capable de pointer vers l'IP du serveur.
- Les ports **80 et 443** libres sur le serveur.

## Ce qui tourne

| Conteneur | Rôle |
|---|---|
| `db` | PostgreSQL 16, données dans un volume Docker |
| `web` | le site Next.js, exposé seulement en interne |
| `collector` | collecte PMU, géocodage, météo, en boucle toutes les 6 h |
| `proxy` | Caddy, termine le HTTPS et relaie vers le site |

Le site n'est jamais exposé directement : seul le proxy écoute sur Internet. Caddy obtient et
renouvelle tout seul le certificat HTTPS de ton domaine.

## Étape 1 — préparer le serveur

Connecte-toi en SSH, puis installe Docker si ce n'est pas déjà fait :

```bash
curl -fsSL https://get.docker.com | sh
```

Vérifie que ça répond, puis ouvre le pare-feu :

```bash
docker --version
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
```

**Si un autre serveur web occupe déjà les ports 80 et 443** (nginx, apache, un panneau comme
Plesk ou Yunohost), arrête-le avant de continuer, sinon Caddy ne pourra pas démarrer. Pour savoir
qui écoute :

```bash
sudo ss -lptn 'sport = :80'
sudo ss -lptn 'sport = :443'
```

## Étape 2 — récupérer le code

```bash
git clone https://github.com/dustya6/chevaux.git
cd chevaux
```

La branche à utiliser est celle de la pull request en cours si elle n'est pas encore fusionnée :

```bash
git checkout vibe/deploiement-e1e540
```

## Étape 3 — configurer

```bash
cd deploy
cp .env.example .env
nano .env
```

Trois valeurs à renseigner :

| Variable | Valeur |
|---|---|
| `DOMAIN` | ton domaine, sans `http://` ni slash final (`chevaux.monsite.fr`) |
| `POSTGRES_PASSWORD` | un mot de passe long, **alphanumérique** |
| `COLLECT_INTERVAL_SECONDS` | `21600` pour toutes les 6 h, `10800` pour toutes les 3 h |

Garde le mot de passe en alphanumérique pur : les caractères `@ : / ? #` casseraient l'adresse de
connexion à la base. Le fichier `.env` contient un secret, il est déjà exclu de Git.

## Étape 4 — faire pointer le domaine

Chez ton hébergeur de domaine, dans la zone DNS, crée un enregistrement :

```
Type : A
Nom  : chevaux   (ou @ pour le domaine nu)
Valeur : l'adresse IP de ton serveur
```

Attends la propagation avant de démarrer, sinon Caddy échouera à obtenir le certificat. Tu peux
vérifier avec :

```bash
dig +short chevaux.monsite.fr
```

La commande doit renvoyer l'IP de ton serveur.

## Étape 5 — lancer

Toujours depuis le dossier `deploy` :

```bash
docker compose up -d --build
```

Le premier lancement prend plusieurs minutes : installation des dépendances et compilation du
site. Suis la progression avec :

```bash
docker compose ps
docker compose logs -f web
```

Quand `proxy`, `web`, `db` et `collector` sont `running`, ouvre `https://ton-domaine` dans un
navigateur.

Au démarrage, la page affiche « La base est vide » : c'est normal, la collecte n'a pas encore
tourné. Elle démarre aussitôt dans le conteneur `collector`.

## Étape 6 — charger l'historique

Sans historique, les statistiques restent squelettiques. Lance un rattrapage, toujours depuis
`deploy` :

```bash
docker compose run --rm collector python -m hippo.cli backfill --start 2026-01-01 --end 2026-12-28
docker compose run --rm collector python -m hippo.cli geocode
docker compose run --rm collector python -m hippo.cli meteo
```

Compte une vingtaine de secondes par journée : environ deux à trois heures pour une année. Tu peux
lancer la commande dans un `tmux` ou un `screen` pour qu'elle survive à la déconnexion SSH.

## Vérifier que tout fonctionne

```bash
docker compose ps                     # les quatre conteneurs doivent être running
docker compose logs --tail 30 collector
curl -I https://ton-domaine          # doit renvoyer 200
```

Sur le site, l'accueil doit lister les courses du jour avec la météo des hippodromes. Compare un
chiffre avec le programme officiel du PMU pour la même course : c'est la vérification la plus
rapide qu'il n'y a pas de décalage.

## Mettre à jour

```bash
cd chevaux
git pull
cd deploy
docker compose up -d --build
```

Les données sont dans un volume Docker, une reconstruction ne les efface pas.

## Sauvegarder la base

```bash
cd deploy
docker compose exec db pg_dump -U hippo hippo > sauvegarde-$(date +%F).sql
```

À faire avant toute mise à jour sensible, et à copier ailleurs que sur le serveur.

## Pièges connus

| Symptôme | Cause | Solution |
|---|---|---|
| Caddy boucle sur « obtaining certificate » | le domaine ne pointe pas encore sur le serveur | vérifier le DNS avec `dig`, attendre la propagation |
| `port is already allocated` sur 80 ou 443 | nginx, apache ou un panneau occupe le port | arrêter l'autre service, ou changer les ports du proxy |
| `Killed` pendant le build | pas assez de RAM | ajouter 1 Go de swap, ou compiler ailleurs |
| site sans données après quelques minutes | la collecte a échoué | `docker compose logs collector` |
| `password authentication failed` | mot de passe modifié après la création du volume | revenir à l'ancien, ou supprimer le volume (perte de données) |
| « too many connections » | `PGPOOL_MAX` trop élevé pour la RAM | descendre à 3 ou 2 |

## Limites à garder en tête

- L'API du PMU n'est ni documentée ni sous licence de réutilisation. Un usage commercial demande
  un cadrage juridique, indépendamment de la technique.
- L'horizon futur est d'un seul jour : le site ne peut pas annoncer les courses d'une semaine.
- Les statistiques météo par cheval ne deviennent lisibles qu'après plusieurs centaines de jours
  d'historique. Le site affiche un avertissement tant que l'échantillon est trop faible.

## Variante sans serveur

Si un jour tu préfères ne plus administrer de machine, le site peut tourner sur Vercel et la base
sur Neon, tous deux gratuits pour ce trafic. Deux réglages comptent alors : **Root Directory = `web`**
dans Vercel, et `PGPOOL_MAX=1` avec la chaîne de connexion *pooled* de Neon. Les workflows
`collecte` et `backfill` du dépôt remplacent alors le conteneur `collector`, à condition de
déclarer `DATABASE_URL` dans les secrets GitHub.
