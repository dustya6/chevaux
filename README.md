# chevaux

Ce dépôt ne sert plus qu'à garder ton nom de domaine actif : un unique conteneur Caddy
affiche une page « Site en préparation » en HTTPS, avec certificat renouvelé automatiquement.

## Mise en ligne

Sur ton serveur (Docker installé) :

```bash
git clone https://github.com/dustya6/chevaux.git
cd chevaux
cp .env.example .env
nano .env                 # renseigne DOMAIN
docker compose up -d
```

Prérequis : le DNS du domaine doit pointer vers l'IP du serveur, et les ports 80/443 libres.

```bash
curl -I https://ton-domaine   # doit renvoyer 200
```

## Contenu

| Fichier | Rôle |
|---|---|
| `docker-compose.yml` | un seul service : le proxy Caddy |
| `Caddyfile` | sert `index.html` sur ton domaine, en HTTPS |
| `index.html` | la page « Site en préparation » |
| `.env.example` | modèle du fichier `.env` (hors Git) |

L'historique Git du projet précédent (collecte PMU et interface web) reste consultable :
`git log` avant ce dépôt, ou l'onglet commits sur GitHub.
