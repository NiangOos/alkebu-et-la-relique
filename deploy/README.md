# Déployer Alkebu sur NVIDIA Brev

Le jeu est un site statique : tout le rendu 3D se fait dans le navigateur de chaque joueur. Le serveur envoie seulement les fichiers (environ 1 à 3 Mo par joueur au premier chargement). Un petit conteneur nginx tient donc 10 joueurs en même temps sans problème, et même beaucoup plus.

**Pas besoin de GPU.** Une instance CPU, la moins chère (2 vCPU, 4 à 8 Go de RAM), suffit largement.

## Fichiers

| Fichier | Rôle |
| --- | --- |
| `Dockerfile` | Image nginx qui contient le jeu |
| `nginx.conf` | Compression gzip, cache des images, revalidation du code à chaque rechargement |
| `docker-compose.yml` | Lance le jeu sur le port 8080 de l'instance et un tunnel Cloudflare public |
| `brev-deploy.sh` | Installe ou met à jour le jeu, puis affiche l'adresse publique |

## 1. Installer la CLI Brev (sur ton ordinateur)

La CLI Brev tourne sous Linux, macOS ou WSL. Sous Windows, ouvre WSL (Ubuntu) puis suis l'installation de la doc Brev, et connecte-toi :

```bash
brev login
```

Tu peux aussi tout faire depuis la console web https://brev.nvidia.com.

## 2. Créer une instance CPU

```bash
brev search cpu --sort price      # liste les types CPU, du moins cher au plus cher
brev create alkebu --type <type-choisi>
```

Dans la console web : **New instance**, choisis une machine **CPU**.

## 3. Installer le jeu sur l'instance

```bash
brev shell alkebu
```

Puis, dans l'instance :

```bash
git clone https://github.com/NiangOos/alkebu-et-la-relique.git
cd alkebu-et-la-relique
bash deploy/brev-deploy.sh
```

Le script construit l'image, lance les conteneurs et affiche une adresse comme `https://xxxx-xxxx.trycloudflare.com`. C'est le lien à donner aux joueurs : HTTPS, sans compte et sans connexion.

Si le dépôt est privé, il faut d'abord ajouter une clé SSH ou un jeton GitHub sur l'instance.

## Pourquoi un tunnel Cloudflare et pas les « Tunnels » de Brev ?

L'onglet **Access → Using Tunnels** de la console Brev donne aussi une URL publique pour un port (ici 8080). Mais la doc Brev précise que ces tunnels demandent une **authentification dans le navigateur** au premier accès, donc chaque joueur devrait se connecter. Le service `tunnel` du `docker-compose.yml` évite ça avec un tunnel Cloudflare rapide (`trycloudflare.com`), ouvert à tous.

Limites du tunnel rapide :

- l'adresse change à chaque redémarrage du conteneur `tunnel` ou de l'instance (relance `bash deploy/brev-deploy.sh` pour la revoir) ;
- Cloudflare le présente comme un outil de test, sans garantie de disponibilité.

Pour une adresse fixe (ex. `alkebu.mondomaine.com`), crée un tunnel nommé dans le tableau de bord Cloudflare Zero Trust et remplace la commande du service `tunnel` par `tunnel --no-autoupdate run --token <TON_TOKEN>`.

## Mettre à jour le jeu

Après un `git push` sur GitHub :

```bash
brev shell alkebu
cd alkebu-et-la-relique
bash deploy/brev-deploy.sh
```

Les joueurs voient la nouvelle version au prochain rechargement de la page.

## Tester depuis ton ordinateur sans lien public

```bash
brev port-forward alkebu --port 8080:8080
```

Puis ouvre http://localhost:8080.

## Arrêter pour ne plus payer

```bash
brev stop alkebu      # arrête l'instance, les conteneurs sont gardés
brev start alkebu     # la relance (puis bash deploy/brev-deploy.sh pour la nouvelle adresse)
brev delete alkebu    # supprime tout, sans retour possible
```

## Différences avec `serve.py`

`serve.py` reste l'outil pour jouer en local pendant le développement. En ligne, le QR code « Jouer avec nous » et le bandeau « Nouvelle version du jeu » n'apparaissent pas : ils dépendent de la route `/__info` de `serve.py`, et `js/share.js` les désactive tout seul quand elle n'existe pas.
