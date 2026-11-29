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
| `auto-update.sh` | Lancé chaque minute sur l'instance : reprend `main` et reconstruit le jeu s'il y a un nouveau commit |
| `install-auto-update.sh` | Installe la tâche cron qui lance `auto-update.sh` |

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

Le script construit l'image et lance les conteneurs. Le jeu tourne alors sur le port 8080 de l'instance ; voir « Le lien public » pour l'ouvrir aux joueurs. Installe ensuite la mise à jour automatique (voir « Mettre à jour le jeu »).

## Le lien public

Le jeu en ligne : **https://alkebulan-app-23my3p4my.gobrev.dev**

C'est un « Secure Link » Brev, créé dans la console : instance `alkebu`, onglet **Access**, section **HTTP Ports**, port **8080**, nom `alkebulan-app`. Par défaut Brev demande aux visiteurs de se connecter. Pour l'ouvrir à tous, il faut cliquer **Share**, cocher **Disable authentication**, puis **confirmer** avec « Yes, disable authentication ». La ligne affiche alors « Authorization : Public ».

Brev ajoute l'identifiant de l'instance au nom (`-23my3p4my`). Si l'instance est supprimée et recréée, il faut refaire le lien et le QR code.

Le service `tunnel` du `docker-compose.yml` donne en plus une adresse de secours `https://….trycloudflare.com`, publique elle aussi, mais qui change à chaque redémarrage du conteneur `tunnel` ou de l'instance.

## Mettre à jour le jeu

C'est automatique : chaque `git push` sur `main` passe en ligne en une à deux minutes. Les joueurs voient la nouvelle version au prochain rechargement de la page. Les autres branches ne sont jamais déployées.

La tâche se met en place une seule fois, sur l'instance :

```bash
brev shell alkebu
cd alkebu-et-la-relique
bash deploy/install-auto-update.sh
```

Pour voir les derniers déploiements :

```bash
brev exec alkebu "tail -20 ~/alkebu-deploy.log"
```

Le dossier du jeu sur l'instance est une simple copie de `main` : toute modification faite à la main dedans est effacée au déploiement suivant.

Pour forcer un déploiement sans attendre :

```bash
brev exec alkebu "cd ~/alkebu-et-la-relique && bash deploy/brev-deploy.sh"
```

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

`serve.py` reste l'outil pour jouer en local pendant le développement. En ligne, le bandeau « Nouvelle version du jeu » n'apparaît pas : il dépend de la route `/__info` de `serve.py`, que `js/share.js` n'interroge que sur `localhost`. Le QR code de l'écran titre donne toujours l'adresse en ligne.
