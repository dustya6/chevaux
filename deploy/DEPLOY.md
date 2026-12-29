# Mettre la plateforme en ligne sur ton serveur

Guide adapté à ta machine `zitsync`, telle qu'elle est aujourd'hui :

- Debian 12, 7,8 Go de RAM dont **1,6 Go disponibles** ;
- **Docker n'est pas installé** ;
- les ports **80 et 443 sont déjà occupés par un Caddy** qui sert probablement ton site actuel.

Conséquence : on ne relance pas un second Caddy. Le site tourne en conteneur, publié uniquement
sur `127.0.0.1`, et **c'est ton Caddy existant qui expose le domaine et gère le HTTPS**.

## Ce qui va tourner

| Conteneur | Rôle | Accessible depuis Internet |
|---|---|---|
| `db` | PostgreSQL 16, volume persistant | non |
| `web` | le site Next.js | non, seulement depuis la machine sur `127.0.0.1:3000` |
| `collector` | collecte PMU, géocodage, météo en boucle | non |

Le conteneur `proxy` existe dans le fichier mais reste désactivé : il ne sert que si un jour tu
veux une machine sans Caddy.

Le collecteur tourne sur deux rythmes. Les courses, les partants et les cotes sont rafraîchis
**toutes les heures** (`COLLECT_INTERVAL_SECONDS`), parce que les cotes bougent jusqu'au départ et
que les arrivées tombent au fil de la journée. La météo, elle, tourne **toutes les six heures**
(`METEO_INTERVAL_SECONDS`) : l'archive Open-Meteo a plusieurs jours de retard, la solliciter plus
souvent ne donnerait aucune donnée supplémentaire.

## Étape 1 — installer Docker

```bash
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker "$USER"
```

Puis **déconnecte-toi et reconnecte-toi en SSH** : sans ça, ton utilisateur n'appartient pas encore
au groupe `docker` et chaque commande demandera `sudo`.

Vérifie :

```bash
docker --version
docker compose version
```

## Étape 2 — récupérer le code

```bash
cd ~
git clone https://github.com/dustya6/chevaux.git
cd chevaux
git checkout vibe/deploiement-e1e540
```

Ce sera `git checkout main` une fois la pull request fusionnée.

## Étape 3 — configurer

```bash
cd ~/chevaux/deploy
cp .env.example .env
nano .env
```

| Variable | Valeur |
|---|---|
| `DOMAIN` | ton sous-domaine, sans `http://` ni slash (`chevaux.monsite.fr`) |
| `POSTGRES_PASSWORD` | long et **alphanumérique pur** |
| `WEB_PORT` | `3000` par défaut |

Garde le mot de passe alphanumérique : `@ : / ? #` casseraient l'adresse de connexion à la base.
Le fichier `.env` contient un secret et il est déjà exclu de Git.

## Comptes et abonnement premium

Le site a désormais des comptes et un accès Premium qui **ne s'achète pas en ligne** : il
s'ouvre uniquement avec un **code cadeau** d'une durée fixée (5 jours, 1 mois, 1 an…). La connexion
se fait par **adresse email et mot de passe** ; un **code à six chiffres** envoyé par email sert à
vérifier l'adresse à la création du compte et à réinitialiser un mot de passe oublié. Les mots de
passe sont stockés sous forme d'empreinte scrypt, jamais en clair.

Sans les variables ci-dessous, le site fonctionne en « mode maquette » : le code s'affiche à
l'écran au lieu d'être envoyé par email, et l'abonnement se simule depuis la page Mon compte.

Le mot de passe est stocké dans les colonnes `mot_de_passe_hache` et `mot_de_passe_maj_at` de la
table `utilisateurs` : une mise à jour qui touche `src/hippo/schema.sql` exige donc de reconstruire
le collecteur, qui applique le schéma à son démarrage.

| Variable | Rôle |
|---|---|
| `APP_URL` | URL publique exacte (`https://chevaux.monsite.fr`), citée dans l'email de connexion |
| `BREVO_API_KEY` | clé d'envoi d'emails (Brevo) ; prioritaire si présente |
| `RESEND_API_KEY` | clé d'envoi d'emails (Resend), utilisée si Brevo n'est pas configuré |
| `MAIL_EXPEDITEUR` | adresse expéditrice, par exemple `Chevaux <connexion@monsite.fr>` |

Brevo est utilisé en priorité dès que `BREVO_API_KEY` est renseignée ; Resend prend le relais
sinon. Dans les deux cas, le domaine de l'adresse expéditrice doit être authentifié chez le
fournisseur (enregistrements SPF et DKIM à ajouter chez ton registrar), faute de quoi les emails
partent en indésirable.

Ajoute-les dans `deploy/.env` puis `docker compose up -d web`. Le cookie de session n'est marqué
`Secure` que lorsque la requête arrive en HTTPS : le site doit rester derrière Caddy, jamais exposé
en HTTP direct.

### Codes cadeaux Premium

Les codes se génèrent depuis le conteneur du collecteur, qui porte déjà le schéma et la connexion à
la base. Chaque code est affiché **une seule fois** : la base ne garde qu'une empreinte SHA-256.

```bash
# un code de 30 jours, noté "amis"
docker compose exec collector python -m hippo.cli code-cadeau --jours 30 --nombre 1 --libelle amis

# cinq codes de 5 jours, à utiliser dans les 60 jours
docker compose exec collector python -m hippo.cli code-cadeau --jours 5 --nombre 5 --expire-dans-jours 60
```

Durées usuelles : `--jours 5`, `--jours 30` (1 mois), `--jours 365` (1 an). Le destinataire saisit
le code depuis la page **Mon compte** : un compte est obligatoire, le code ne sert qu'une fois, et
plusieurs codes s'additionnent sur la même date de fin.

Le jour où Stripe sera branché, ces réglages restent valables ; les accès donnés par code cadeau
(`origine = 'code_cadeau'`) restent distincts des abonnements payés.

## Étape 4 — vérifier que le port local est libre

```bash
ss -lptn 'sport = :3000'
```

Si quelque chose écoute déjà sur 3000, choisis un autre port dans `.env` (`WEB_PORT=3010` par
exemple) et reporte la même valeur dans le bloc Caddy de l'étape 6.

## Étape 5 — construire et démarrer

Toujours depuis `~/chevaux/deploy` :

```bash
docker compose build
```

**Fais le build séparément avant de démarrer.** Ta machine n'a que 1,6 Go de mémoire disponible et
la compilation du site est l'étape gourmande : tu verras immédiatement si elle passe, sans avoir
trois conteneurs à moitié lancés.

Si le build est tué (`Killed`, code 137), ajoute 2 Go de swap et relance :

```bash
sudo fallocate -l 2G /swapfile
sudo chmod 600 /swapfile
sudo mkswap /swapfile
sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
```

Une fois le build réussi :

```bash
docker compose up -d
docker compose ps
```

Les trois conteneurs doivent être `running`. Le site n'est pour l'instant joignable que depuis la
machine :

```bash
curl -I http://127.0.0.1:3000
```

Doit répondre `200`. Au premier lancement la page dit « La base est vide » : la collecte démarre
juste après dans le conteneur `collector`.

## Étape 6 — brancher ton domaine

Deux choses, dans cet ordre.

**1. Le DNS.** Chez ton hébergeur de domaine, crée un enregistrement vers l'IP du serveur :

```
Type : A
Nom  : chevaux        (ou le sous-domaine voulu)
Valeur : l'IP de zitsync
```

Vérifie la propagation avant d'aller plus loin, sinon Caddy échouera à obtenir le certificat :

```bash
dig +short chevaux.monsite.fr
```

**2. Ton Caddy existant.** Trouve son fichier de configuration :

```bash
systemctl cat caddy | grep -i -E "caddyfile|exec"
```

Le plus souvent c'est `/etc/caddy/Caddyfile`. Édite-le et ajoute à la fin le bloc fourni dans
`deploy/Caddyfile.existant`, en remplaçant le domaine :

```bash
sudo cp ~/chevaux/deploy/Caddyfile.existant /tmp/bloc-caddy.txt
sudo nano /etc/caddy/Caddyfile
```

```caddyfile
chevaux.monsite.fr {
	encode zstd gzip
	reverse_proxy 127.0.0.1:3000
}
```

Valide la syntaxe **avant** de recharger, puis recharge :

```bash
sudo caddy validate --config /etc/caddy/Caddyfile
sudo systemctl reload caddy
```

`caddy validate` est l'étape à ne pas sauter : elle refuse un fichier mal formé plutôt que de
laisser tomber le Caddy qui sert déjà tes autres sites.

Puis `https://chevaux.monsite.fr` doit répondre, avec un certificat obtenu automatiquement.

## Étape 7 — charger l'historique

Sans historique, les statistiques restent vides. Depuis `deploy` :

```bash
docker compose run --rm collector python -m hippo.cli backfill --start 2026-01-01 --end 2026-12-28
docker compose run --rm collector python -m hippo.cli geocode
docker compose run --rm collector python -m hippo.cli meteo
```

Compte une vingtaine de secondes par journée, soit deux à trois heures pour une année. Lance-le
dans un `tmux` ou un `screen` pour que la commande survive à une coupure SSH :

```bash
tmux new -s backfill
# lance la commande, puis Ctrl+B puis D pour détacher
tmux attach -t backfill   # pour revenir
```

## Vérifier que tout fonctionne

```bash
cd ~/chevaux/deploy
docker compose ps                       # db, web, collector : running
docker compose logs --tail 40 collector
curl -I https://chevaux.monsite.fr      # 200
```

Sur le site, l'accueil doit lister les courses du jour avec la météo des hippodromes. Compare un
chiffre avec le programme officiel du PMU pour la même course : c'est la vérification la plus
rapide qu'il n'y a pas de décalage.

## Mettre à jour

```bash
cd ~/chevaux
git pull
cd deploy
docker compose build
docker compose up -d
```

Les données vivent dans un volume Docker : une reconstruction ne les efface pas.

## Sauvegarder la base

```bash
cd ~/chevaux/deploy
docker compose exec db pg_dump -U hippo hippo > ~/sauvegarde-$(date +%F).sql
```

À faire avant toute mise à jour sensible, et à copier ailleurs que sur ce serveur.

## Pièges connus

| Symptôme | Cause | Solution |
|---|---|---|
| `permission denied` sur docker | groupe `docker` pas encore actif | se reconnecter en SSH |
| build tué, code 137 | pas assez de RAM | ajouter 2 Go de swap |
| `port is already allocated` | `WEB_PORT` déjà pris | changer de port dans `.env` |
| Caddy refuse de recharger | bloc Caddyfile mal formé | `sudo caddy validate` avant de recharger |
| certificat jamais obtenu | DNS pas encore propagé | vérifier avec `dig`, attendre |
| site sans données | collecte en échec | `docker compose logs collector` |
| `password authentication failed` | mot de passe changé après création du volume | revenir à l'ancien, ou supprimer le volume (perte de données) |
| « too many connections » | `PGPOOL_MAX` trop élevé | descendre à 3 |

## Limites à garder en tête

- L'API du PMU n'est ni documentée ni sous licence de réutilisation. Un usage commercial demande un
  cadrage juridique, indépendamment de la technique.
- L'horizon futur est d'un seul jour : le site ne peut pas annoncer les courses d'une semaine.
- Les statistiques météo par cheval ne deviennent lisibles qu'après plusieurs centaines de jours
  d'historique. Le site affiche un avertissement tant que l'échantillon est trop faible.
- Ta machine a déjà 6 Go occupés : vérifie ce qui tourne (`ps aux --sort=-%mem | head -6`) avant
  d'ajouter d'autres services.

## Si un jour tu n'as plus de Caddy

Le fichier compose contient un conteneur `proxy` désactivé par défaut. Sur une machine où les ports
80 et 443 sont libres :

```bash
docker compose --profile proxy up -d
```

Caddy s'occupe alors du HTTPS depuis le conteneur, avec le fichier `deploy/Caddyfile`.
