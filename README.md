# Alkebu et la relique

Jeu web en 3D (Three.js) fait pendant la Goethe Game Jam 2026 à Dakar, sur le thème « Sunu Cosaan, Sunu Doole, Sunu ëllëg ».

Alkebu, une fille d'aujourd'hui, est aspirée dans une relique : une carte du Sénégal en 14 îles flottantes, une par région, chacune portant le nom du royaume d'antan qui s'y trouvait. Chaque royaume dort. Pour le réveiller, elle relève un défi lié à une grande figure de son histoire, puis repart en car rapide volant vers le suivant.

La démo contient deux royaumes :

- **Le Waalo** (Saint-Louis) : le sabar de Ndaté Yalla Mbodj. Le griot joue une phrase, Alkebu la reprend sur D F J K, et la musique n'avance que si on tape juste.
- **Le Cayor** (Louga) : le chemin de Malaw. Un plateau au tour par tour pour ramener le cheval de Lat Dior jusqu'à lui, sans se faire voir des soldats ni écraser par le train.

## Lancer le jeu

Il faut Python 3 et une connexion internet (Three.js et les polices viennent d'un CDN).

```bash
python3 serve.py
```

Puis ouvrir http://localhost:8769.

Le serveur écoute aussi sur le réseau local. Sur l'écran titre de l'ordinateur qui lance le serveur, un QR code donne l'adresse aux autres joueurs du même wifi. Quand un fichier change, chaque joueur voit un bandeau « Nouvelle version du jeu » pour recharger.

## Mettre le jeu en ligne

Pour l'héberger sur NVIDIA Brev (nginx dans Docker + lien public), voir [deploy/README.md](deploy/README.md).

## Options dans l'adresse

| Option | Effet |
| --- | --- |
| `#dev` | Bouton « Passer le défi » (ou touche N) : le défi compte comme gagné, l'animation et l'histoire restent |
| `#debug` | Pas d'écran titre, touche P pour réveiller la région active d'un coup |
| `#debug&title` | Mode debug avec l'écran titre |
| `#map` | Démarre sur la vue de la carte |
| `#unlock=all` | Ouvre les 14 régions |

Les options se combinent : `#dev&map`.

## Commandes

- ZQSD ou flèches pour marcher, Maj pour courir, glisser la souris pour regarder
- E ou Entrée pour parler, M pour la carte
- Sabar : D F J K (ou clic sur les boutons du tambour)
- Plateau de Louga : ZQSD ou clic sur une case voisine, Espace pour attendre, R pour recommencer

## Organisation du code

| Fichier | Rôle |
| --- | --- |
| `js/main.js` | Boucle du jeu, modes, caméra, dialogues, enchaînement des régions |
| `js/world.js` | Les 14 îles, le ciel, le décor, les statues |
| `js/regions.js` | Contours et données des régions |
| `js/alkebu.js` | Le personnage provisoire |
| `js/music.js`, `js/song.js` | Le défi du sabar et sa partition |
| `js/strategy.js`, `js/board-logic.js`, `js/figures.js` | Le plateau de Louga, ses règles et ses pièces |
| `js/car.js`, `js/flight.js` | Le car rapide et les vols entre régions |
| `js/backdrop.js` | Les décors peints qui se lèvent derrière les statues |
| `js/audio.js` | Les sons, tous générés en code (Web Audio) |
| `js/share.js` | QR code pour rejoindre et alerte de nouvelle version |
| `serve.py` | Serveur local sans cache, ouvert au réseau |
| `assets/` | Portraits, décors et affiche ; `assets/ref/` garde les fiches d'Alkebu |

Les images de `assets/` ont été générées avec Higgsfield. Les faits historiques et les phrases de sabar restent à faire vérifier par un griot ou un historien.
