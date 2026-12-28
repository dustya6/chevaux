# Mettre la plateforme en ligne

Ce guide décrit la voie la plus simple : aucun serveur à administrer, aucun logiciel à installer,
et rien à payer pour démarrer.

## Ce qu'il te faut

- Ton nom de domaine (tu l'as déjà).
- Un compte GitHub (le dépôt `chevaux` est déjà dessus).
- C'est tout : ni Python local, ni carte bancaire pour commencer.

## Comment les pièces s'assemblent

| Brique | Rôle | Coût |
|---|---|---|
| **Vercel** | sert le site Next.js | gratuit pour ce trafic |
| **Neon** | héberge PostgreSQL | gratuit pour démarrer |
| **GitHub Actions** | fait tourner le collecteur chaque jour | gratuit, le dépôt est public |
| **Ton domaine** | pointe vers Vercel | ce que tu paies déjà |

Une règle importante : **le collecteur ne tourne pas sur Vercel**. Une fonction serverless ne peut
pas exécuter un rattrapage de plusieurs heures ni maintenir une connexion longue. Le collecteur
tourne sur GitHub Actions et écrit dans la même base que le site.

## Étape 1 — la base de données

1. Crée un compte sur [neon.com](https://neon.com) et un nouveau projet, en région européenne.
2. Dans l'onglet de connexion, copie la chaîne **pooled**, celle dont l'hôte contient `-pooler` :

   ```
   postgresql://utilisateur:motdepasse@ep-xxx-pooler.eu-central-1.aws.neon.tech/neondb?sslmode=require
   ```

3. Garde-la de côté. Utilise bien la version *pooled* : sur Vercel, chaque instance peut ouvrir
   ses propres connexions, et le pooler évite de saturer la base.

## Étape 2 — déclarer le secret dans GitHub

1. Dépôt → **Settings** → **Secrets and variables** → **Actions** → **New repository secret**.
2. Nom : `DATABASE_URL`. Valeur : la chaîne Neon copiée à l'étape 1.

Sans ce secret, toutes les collectes échouent immédiatement.

## Étape 3 — mettre le site en ligne

1. Sur [vercel.com](https://vercel.com), **Add New** → **Project**, puis importe `dustya6/chevaux`.
2. **Root Directory : `web`**. C'est le réglage à ne pas rater : sans lui, Vercel cherche un
   `package.json` à la racine du dépôt et le build échoue.
3. Ajoute deux variables d'environnement :

   | Nom | Valeur |
   |---|---|
   | `DATABASE_URL` | la chaîne Neon pooled |
   | `PGPOOL_MAX` | `1` |

   `PGPOOL_MAX=1` limite chaque instance serverless à une connexion. La base reste saine même
   avec plusieurs instances en parallèle.
4. **Deploy**. Le premier build prend une à deux minutes.

## Étape 4 — ton nom de domaine

1. Vercel → ton projet → **Settings** → **Domains** → **Add**, puis saisis ton domaine
   (`monsite.fr`) ou un sous-domaine (`chevaux.monsite.fr`).
2. Vercel affiche alors **les enregistrements DNS exacts à créer**. Recopie-les chez ton
   hébergeur de domaine, dans sa zone DNS. Ce sont typiquement un enregistrement `A` pour le
   domaine nu et un `CNAME` pour le `www`, mais les valeurs affichées par Vercel font foi : ne les
   remplace pas par des adresses trouvées ailleurs.
3. Compte quelques minutes à quelques heures pour la propagation. Vercel émet le certificat HTTPS
   automatiquement, tu n'as rien à configurer.

## Étape 5 — la collecte automatique

Deux workflows sont fournis.

**`collecte`** tourne deux fois par jour (05:20 et 11:20 UTC, soit 06:20 et 12:20 à Paris) :
schéma, programme du jour, partants, historique, géocodage des hippodromes manquants, météo.

**`backfill`** se lance à la main pour charger le passé : onglet **Actions** → `backfill` →
**Run workflow**, puis renseigne `start` et `end`.

Pour l'historique, commence par quelques mois plutôt que cinq ans :

```
start : 2026-01-01
end   : 2026-12-28
```

Compte environ vingt secondes par journée, soit deux à trois heures pour une année complète. Un
job GitHub Actions peut tourner six heures, une année tient donc dans un seul lancement. Les
périodes plus longues se découpent en plusieurs lancements.

## Vérifier que tout fonctionne

- Ouvre le site : l'accueil doit lister les courses du jour avec la météo des hippodromes.
- Onglet **Actions** : le dernier run `collecte` doit être vert.
- Si le site affiche « La base est vide », deux causes possibles : la collecte n'a pas encore
  tourné, ou `DATABASE_URL` est incorrect.
- Compare un chiffre du site avec le programme officiel du PMU pour la même course. C'est la
  vérification la plus rapide qu'il n'y a pas de décalage.

## Pièges connus

| Symptôme | Cause | Solution |
|---|---|---|
| build Vercel sans `package.json` | Root Directory non défini | mettre `web` dans Root Directory |
| `too many connections` | chaîne non pooled ou pool trop large | chaîne `-pooler` et `PGPOOL_MAX=1` |
| erreur SSL | `sslmode` retiré de l'URL | conserver `?sslmode=require` |
| page sans données | base vide | lancer `backfill` depuis Actions |
| pas de courses affichées demain | limite de la source PMU | l'API ne publie que J+1, c'est normal |
| tranches météo toutes vides | historique trop court | charger davantage de jours |

## Limites à garder en tête

- L'API du PMU n'est ni documentée ni sous licence de réutilisation. Un usage commercial demande
  un cadrage juridique, indépendamment de la technique.
- L'horizon futur est d'un seul jour : le site ne peut pas annoncer les courses d'une semaine.
- Les statistiques météo par cheval ne deviennent lisibles qu'avec plusieurs centaines de jours
  d'historique. Le site affiche un avertissement tant que l'échantillon est trop faible.

## Variante sans Vercel

Si tu préfères tout garder sur une machine à toi, un VPS (OVH, Scaleway, Hetzner, de l'ordre de
5 à 10 € par mois) peut faire tourner PostgreSQL, le site et le collecteur via Docker. C'est plus
de contrôle et plus d'administration. Cette voie demande un `Dockerfile` et un `docker-compose.yml`
qui ne sont pas encore dans le dépôt : demande-les si tu choisis cette option.
