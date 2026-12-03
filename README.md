# Alkebu et la relique

Jeu web en 3D (Three.js) fait pendant la Goethe Game Jam 2026 à Dakar, sur le thème « Sunu Cosaan, Sunu Doole, Sunu ëllëg ».

Alkebu, une fille d'aujourd'hui, est aspirée dans une relique : une carte du Sénégal en 14 îles flottantes, une par région, chacune portant le nom du royaume d'antan qui s'y trouvait. Chaque royaume dort. Pour le réveiller, elle relève un défi lié à une grande figure de son histoire, puis repart en car rapide volant vers le suivant.

La démo contient cinq royaumes :

- **Le Waalo** (Saint-Louis) : le sabar de Ndaté Yalla Mbodj. Le griot joue une phrase, Alkebu la reprend sur D F J K. La jauge part de 10 % : chaque bon coup la remplit, une note ratée ou une mauvaise touche la fait baisser. Va au bout du morceau sans tomber à 0 % pour réveiller la reine, sinon il faut recommencer.
- **Le Cayor** (Louga) : le chemin de Malaw. Un plateau au tour par tour pour ramener le cheval de Lat Dior jusqu'à lui, sans se faire voir des soldats ni écraser par le train.
- **Le Baol** (Diourbel) : la mémoire du poète du wolofal. Ses mots se sont effacés avec ses lettres : cinq fois, il cherche un souvenir de l'histoire du Baol (tiré parmi dix) et Alkebu l'aide à le retrouver. Chaque réponse est écrite sur une tablette en bois : Alkebu marche jusqu'au cercle de la tablette choisie. Une bonne réponse fait voler une lettre arabe sur le grand tableau du poète. Trois lettres (ك ت ب, la racine du mot « écrire ») le réveillent, trois erreurs le rendorment. Questions et règles écrites par Tafouiny.
- **Le Diander** (Thiès) : la tapisserie de Thiès. À côté de la statue de Senghor, un métier à tisser porte une tapisserie découpée en neuf carrés : un taquin 3 × 3. Huit carrés sont mélangés et le neuvième manque ; en suivant le carton du peintre, on les fait glisser un à un dans la case vide. Un carré à sa place brille d'un fil d'or, la statue reprend ses couleurs à mesure que l'image revient, et le neuvième carré est retissé à la fin. Il faut finir en 1 min 30 : dans les 30 dernières secondes, le chrono passe au rouge et la musique accélère (jusqu'à une fois et demie sa vitesse), les 10 dernières secondes font tic-tac. Si le temps est écoulé, la lissière remélange la tapisserie et le chrono repart. Puis Senghor et une lissière racontent la manufacture créée à Thiès en 1966.
- **Le pays lébou** (Dakar) : la barre de Yoff. Une course sur trois voies, vue de derrière la pirogue peinte d'un pêcheur lébou, du large jusqu'à la plage de Yoff. D'abord les rochers, les filets et les pirogues qui partent en mer : changer de voie pour les éviter et attraper les poissons d'or. Puis la barre : de grosses vagues barrent toute la mer, il faut sauter par-dessus au bon moment. Un choc ralentit la pirogue et fait tomber un poisson. Le pêcheur ne reprend sa pirogue qu'avec au moins 8 poissons d'or à bord : en arrivant sur la plage avec moins, la course repart du large. Environ 30 secondes.

**La bibliothèque de la relique** (touche V ou bouton « Bibliothèque », depuis le jeu ou la carte) : une petite pièce à part, entre deux rangées d'étagères de livres, où Alkebu se promène parmi les œuvres qu'elle a gagnées. Chaque royaume réveillé accroche son sous-verre au mur du fond, éclairé, avec son nom ; ceux qui dorment encore restent gris, avec un « ? ». Devant une œuvre gagnée (ou d'un clic dessus), on ouvre sa page éducative : le sous-verre et ses images (portrait, tapisserie), l'histoire en bref, les dates à retenir, un mot à apprendre, un « Le savais-tu ? » et ce que représentait l'épreuve. On passe d'une page à l'autre avec ← → ou les boutons. Le tapis « Sortie », Échap ou le bouton « Sortir » ramènent Alkebu là où elle était. À la fin de la démo, la bibliothèque s'ouvre d'elle-même. Les textes sont dans `js/library-works.js` : comme les dialogues, ils restent à faire relire par un griot ou un historien.

## Lancer le jeu

Il faut Python 3 et une connexion internet (Three.js et les polices viennent d'un CDN).

```bash
python3 serve.py
```

Puis ouvrir http://localhost:8769.

Sur l'écran titre d'un ordinateur, un QR code donne l'adresse du jeu en ligne (la constante `PUBLIC_URL` de `js/share.js`, le lien stable de Brev). Avec `serve.py`, quand un fichier change, chaque joueur voit un bandeau « Nouvelle version du jeu » pour recharger.

Entrée ou un clic sur l'écran titre lance le film d'intro (`assets/intro.mp4`, 26 s), sans paroles, porté par une musique épique aux tambours calée sur les images : Dakar, la relique, le vortex, les héros de pierre, puis la plongée vers le jeu. Le dernier plan est rendu par le moteur du jeu lui-même (en 1080p) : la caméra descend vers Alkebu et s'arrête exactement sur la caméra de départ, Alkebu dans la pose où le jeu la reprend, donc le film se fond dans la partie sans saut. Quand Alkebu a posé le pied, un court silence, puis son grand-père l'accueille en wolof (`assets/welcome-wolof.mp3`, sous-titré en français) pendant que les sons du jeu baissent. Échap, Entrée ou le bouton « Passer l'intro » coupent le film.

Chaque réplique des dialogues est dite par son personnage, avec une voix par personnage (Alkebu, le griot, les héros de pierre, la lissière, le pêcheur), et les sons du jeu baissent pendant qu'il parle. L'apprenti du car rapide crie lui aussi la destination, puis « Aytcha niou dem ! » au décollage, chaque réplique attendant la fin de la précédente. Une réplique dont on change le texte s'affiche sans voix tant qu'elle n'est pas réenregistrée.

## Mettre le jeu en ligne

Pour l'héberger sur NVIDIA Brev (nginx dans Docker + lien public), voir [deploy/README.md](deploy/README.md).

## Version développeur : /dev

L'adresse normale ne donne que le jeu. Les raccourcis pour tester plus vite n'existent que sur **/dev**, en local comme en ligne : http://localhost:8769/dev ou https://alkebulan-app-23my3p4my.gobrev.dev/dev. L'onglet du navigateur affiche alors « (dev) ».

Sur /dev :

- Le bouton « Passer le défi » (ou la touche N) compte le défi en cours comme gagné : l'animation de la statue et la suite de l'histoire restent.
- Le bouton « Accès direct aux défis », en haut à gauche de la carte (M ou le bouton Carte), est sur « oui » au départ : un clic sur une région dont le défi existe y emmène directement, même grise. Les régions d'avant comptent comme réveillées. Le navigateur se souvient du choix.
- La touche P réveille d'un coup la région active.
- Sur le taquin de Thiès, le panneau donne la solution la plus courte depuis le plateau en cours, en flèches (la direction où glisse chaque carré, qui est aussi la touche à presser). Elle se recalcule après chaque coup ; dans la console, `alkebu.tapestry.solution()` la renvoie aussi.
- Sur le plateau de Louga, Malaw peut attendre un tour (Espace, le bouton « Attendre », ou un clic sur sa propre case). Les deux plateaux se résolvent sans attendre.
- Les options d'adresse ci-dessous marchent, par exemple `/dev#debug&map`. Sur l'adresse normale, elles sont ignorées.

| Option | Effet |
| --- | --- |
| `#debug` | Pas d'écran titre |
| `#debug&title` | Mode debug avec l'écran titre |
| `#map` | Démarre sur la vue de la carte |
| `#unlock=all` | Ouvre les 14 régions |

## Zone de test : /zone.html

Le royaume pilote de la phase 1 de la roadmap, à part du jeu : une seule grande zone de mission fermée (320 m de large), le Waalo endormi, jouable du début à la fin. Elle a d'abord servi (phase 0) à vérifier qu'une zone bien plus grande, pleine de vrais arbres, tient dans le navigateur d'un téléphone.

- Au départ tout est gris, les arbres sont nus, on n'entend que le vent. Alkebu arrive près de son grand-père griot, à côté de la relique fêlée : il lui raconte l'Oubli et lui confie la mission (le fil de l'histoire, `OPENING` dans `js/zone-story.js`).
- Le verre de la relique est brisé en trois : un éclat de mémoire par épisode du Waalo, à vivre dans l'ordre de l'histoire. Une colonne de lumière, haute et hors du brouillard pour se voir de toute la zone, se dresse au-dessus de la figure de l'épisode suivant ; E près d'elle lance son récit, puis son défi. Gagné, la figure raconte la suite et l'éclat s'envole vers les losanges en haut à gauche ; son morceau revient dans la relique.
  - XVIIIe siècle, le grand sabar du Brak : le conseil des Seb ak Baor vient de choisir un nouveau Brak, et l'Oubli a figé la fête du village en plein élan, tambours, chanteuses, danseuses et foule gris comme des statues. Le maître tambour confie le nder (le tambour qui mène) à Alkebu. Les notes tombent sur quatre ronds en bas de l'écran (D, F, J, K, ou les ronds au doigt) ; chaque coup juste pousse un cercle de couleur autour d'elle, et ceux qu'il atteint reprennent vie et jouent avec elle : les tambours, puis les chanteuses, puis les danseuses qui entrent dans le cercle et sautent sur les notes d'or, et enfin le Brak qui arrive à cheval. L'orchestre se construit avec eux, chaque groupe réveillé ajoute sa partie ; les notes ratées laissent le gris revenir. Si le gris reprend tout, la fête se fige et on recommence. Environ une minute. Ce défi se joue dans le village lui-même (`js/zone-fete.js`), et le village reste en couleur et en fête une fois l'épisode gagné ; les deux autres se jouent sur un panneau (`js/zone-challenges.js`).
  - 1820, le mardi de Nder : vue de dessus, la ville et sa palissade à six portes. Les nuages de poussière des cavaliers arrivent vers une porte ; toucher la porte (ou son chiffre) y envoie une des trois gardiennes, qui la tient jusqu'à repousser les cavaliers. Tenir jusqu'à ce que la pirogue des deux princesses ait traversé ; trois portes forcées et on recommence. Rien de violent n'est montré.
  - 1855, le sabar de la linguère : le griot du village joue un rythme sur les quatre frappes (D, F, J, K), Alkebu le rejoue à son rythme ; cinq rythmes de plus en plus longs, trois fausses notes permises. La statue de Ndaté Yalla se réchauffe à chaque rythme et se réveille en couleur à la fin.
  - Les textes sont des brouillons, à faire relire par le comité et l'historien, surtout le choix du Brak par le Seb ak Baor, le nom du tambour qui mène (nder) et le Talaatay Nder (1820).
- Les trois objets du Waalo se cachent dans la zone, sans colonne de lumière : ils scintillent seulement quand Alkebu passe à moins de 35 m. Près de l'un d'eux, E le prend et sa fiche s'ouvre ; I (ou le bouton « Sac ») ouvre le sac. Chacun sert : le sabar montre par une flèche qui bat comme le tambour où l'histoire continue, et pardonne deux fausses notes de plus au défi du sabar ; à la fête du Brak, les chanteuses font de la calebasse un tambour et chaque fausse note coûte moitié moins ; le pagne tissé, Alkebu le porte. Les objets sont décrits dans `js/objects.js`.
- Les trois éclats réunis, E près de la relique la libère : une vague de couleur part de la relique, les feuilles repoussent, les habitants et les oiseaux apparaissent, la musique entre. Le grand-père dit ce qu'elle a accompli, puis une carte clôt la zone (les trois épisodes, les objets trouvés, le Cayor à suivre) : continuer à explorer, ou rejouer la zone.
- La progression (éclats, objets, récit déjà vu) reste dans le navigateur. R remet tout en gris, éclats et objets compris. Depuis la console, `zone.story()`, `zone.talkTo(id)`, `zone.play(id)`, `zone.win()`, `zone.skipTalk()`, `zone.fete()`, `zone.feteSkip(n)` et `zone.feteAuto()` aident à tester un épisode sans le jouer.
- Les arbres sont générés par code, style « réaliste peint » : acacias en parasol, baobabs et buissons poussés par [ez-tree](https://github.com/dgreenheck/ez-tree) (MIT, copié dans `js/vendor/ez-tree/`), rôniers construits à la main dans `js/zone-trees.js`. Écorce et feuilles texturées, lumière douce, pas de trait d'encre sur la végétation (Alkebu garde le sien). Le sol a le grain d'une vraie photo de terre.
- Chaque espèce a trois formes. Autour d'Alkebu les arbres sont dessinés en entier (écorce, feuilles, vent, ombres) ; plus loin, chaque arbre devient une image de lui-même sur deux cartes croisées (quatre triangles), dessinée une fois au chargement, feuillue et nue. Le tri proche / loin se refait tous les 3 m. L'herbe est découpée en carrés de 80 m et seulement dessinée autour d'Alkebu. Le gris et la couleur sont un seul effet de shader, sans deuxième version du décor.
- Alkebu bute contre les troncs, les cases et la pierre de la relique, et glisse le long. L'herbe et les buissons s'écartent autour d'elle quand elle les traverse (dans le shader, sans calcul en plus).
- `?muet` : aucun son, pour les fenêtres de test (le jeu lui-même le comprend aussi : `/?muet`, `/dev?muet`). `?auto` saute la carte de départ (et ne lance pas le son non plus).
- Ordres de grandeur, zone libérée : `low` environ 130 k triangles et 55 appels de dessin, `mid` 430 k et 85, `high` 1,1 M et 85.
- `?q=low`, `?q=mid` ou `?q=high` règlent la densité, les ombres et la résolution (par défaut : `mid` sur téléphone, `high` sur ordinateur). Le panneau en haut à droite donne les images par seconde, les appels de dessin et les triangles.
- Sur un téléphone du même réseau Wi-Fi : l'adresse « network » que donne `serve.py`, suivie de `/zone.html?q=low`.
- `/arbres.html` est le labo des arbres : chaque espèce, trois variantes côte à côte, avec leur nombre de triangles. `?only=acacia` (ou `baobab`, `palm`, `bush`) n'en montre qu'une. Il sert à régler leurs formes dans `js/zone-trees.js`.

## Commandes

- ZQSD ou flèches pour marcher, Maj pour courir, glisser la souris pour regarder
- E ou Entrée pour parler, M pour la carte, V pour la bibliothèque (E devant une œuvre pour lire sa page, ← → pour feuilleter, Échap pour fermer puis sortir)
- Sabar : D F J K (ou clic sur les boutons du tambour)
- Plateau de Louga : ZQSD ou clic sur une case voisine, R pour recommencer (Espace pour attendre, sur /dev seulement)
- Mémoire du poète (Baol) : marcher jusqu'au cercle d'une tablette, ou 1 2 3, ou clic sur la tablette, Entrée pour continuer
- Tapisserie de Thiès (taquin 3 × 3) : clic sur un carré voisin de la case vide pour l'y faire glisser, ou ZQSD / flèches pour pousser un carré vers la case vide
- Barre de Yoff : ← → ou Q D pour changer de voie, ↑ Z ou Espace pour sauter

Sur téléphone ou tablette (debout ou couché) :

- Joystick en bas à gauche pour marcher : plus on le pousse, plus Alkebu va vite ; le garder au bord une seconde pour courir. Glisser ailleurs pour regarder
- Toucher le bouton qui apparaît près d'une statue pour parler, toucher la boîte de dialogue pour continuer, bouton « Carte »
- Sabar : taper sur les boutons du tambour
- Plateau de Louga : toucher une case voisine, bouton « Recommencer » (« Attendre » en plus sur /dev)
- Mémoire du poète (Baol) : marcher jusqu'au cercle d'une tablette (joystick à droite) ou toucher la tablette, bouton « Continuer »
- Tapisserie de Thiès : toucher un carré voisin de la case vide pour l'y faire glisser
- Barre de Yoff : glisser le doigt à gauche ou à droite pour changer de voie, vers le haut pour sauter
- Bibliothèque : bouton « Bibliothèque », joystick pour marcher, toucher une œuvre (ou le bouton qui apparaît devant) pour lire sa page, bouton « Sortir »
- La croix du panneau quitte le défi

## Ajouter un épisode

Un épisode s'ajoute dans `js/episodes.js`, sans toucher au moteur : une entrée qui dit son royaume, son époque, quel défi le joue (`sabar`, `board`, `riddles`, `loom` ou `pirogue`), les réglages de ce défi (plateaux, énigmes, temps, poissons à ramener), les répliques avant et après, la ligne de récompense et où va le car rapide ensuite. Le haut du fichier décrit chaque champ.

Un royaume peut avoir plusieurs épisodes : ils se jouent dans l'ordre de la liste, et le royaume ne se réveille qu'une fois tous gagnés. Une faute dans une entrée (royaume ou défi inconnu, réplique mal écrite) s'affiche dans la console au chargement. Une nouvelle réplique reste muette tant que sa voix n'est pas enregistrée.

## Organisation du code

| Fichier | Rôle |
| --- | --- |
| `js/main.js` | Boucle du jeu, modes, caméra, dialogues, enchaînement des épisodes et des régions |
| `js/objects.js` | Les objets à garder, décrits par des données : royaume, sorte (objet de héros ou trésor du quotidien), époque, fiche, usage dans le jeu, dessin |
| `js/shards.js` | Les éclats de mémoire à l'écran : l'éclat gagné et son nom, qui s'envolent vers leur losange (jeu et zone de test) |
| `js/episodes.js` | Les épisodes, décrits seulement par des données : royaume, époque, défi, réglages du défi, répliques, récompense, suite |
| `js/save.js` | La partie gardée dans le navigateur (royaumes réveillés, épisodes gagnés, pages lues) et le code pour la reprendre sur un autre appareil |
| `js/world.js` | Les 14 îles, le ciel, le décor (baobabs, palmiers, acacias, cases, roseaux du Waalo, champs d'arachide du Baol, herbe), les statues |
| `js/wind.js` | Le vent : palmes, cimes, herbe, roseaux, et le tissu des statues réveillées bougent dans le shader, le trait d'encre suit |
| `js/regions.js` | Contours et données des régions (le Waalo, le Cayor et le Baol suivent les anciens royaumes : le delta jusqu'à Dagana, le royaume côtier, le Baol jusqu'à la Petite-Côte) |
| `js/alkebu.js` | Alkebu en 3D : chargement du modèle, attente, marche, mains sur le sabar, assise dans le car (formes simples en secours) |
| `js/music.js`, `js/song.js` | Le défi du sabar et sa partition |
| `js/strategy.js`, `js/board-logic.js`, `js/figures.js` | Le plateau de Louga, ses règles et ses pièces |
| `js/riddles.js`, `js/poet.js` | La mémoire du poète (le Baol) et ses règles, la scène des tablettes et du tableau |
| `js/voices.js`, `js/speech.js` | Le lien entre chaque réplique et son fichier de voix dans `assets/voice/`, et la lecture de ces voix |
| `js/pirogue.js` | La barre de Yoff : la course à trois voies, la pirogue lébou, les rochers, les filets et les vagues |
| `js/tapestry.js` | La tapisserie de Thiès : le métier à tisser et son taquin 3 × 3, huit carrés à faire glisser, le neuvième revient à la fin |
| `js/car.js`, `js/flight.js` | Le car rapide et les vols entre régions |
| `js/backdrop.js` | Les décors peints qui se lèvent derrière les statues |
| `js/zone.js`, `zone.html`, `css/zone.css` | La zone du Waalo (royaume pilote de la roadmap) : grande zone fermée, arbres proches en entier et lointains en images, figures des épisodes, dialogues, passage du gris à la couleur |
| `js/zone-story.js` | Le récit du Waalo en données : l'ouverture du grand-père, les trois épisodes (lieu, figure, défi, textes), la fin |
| `js/zone-fete.js` | Le premier défi de la zone, joué dans le village : la foule figée de la fête du Brak, et le sabar qui lui rend vie et couleur |
| `js/zone-challenges.js` | Les deux autres défis de la zone, sur un panneau : les portes de Nder, le sabar en question-réponse |
| `js/zone-trees.js`, `arbres.html` | Les arbres de la zone générés par code (acacia, baobab, buisson par ez-tree ; rônier à la main) et leur labo |
| `js/vendor/ez-tree/`, `assets/ez-tree/` | Le générateur d'arbres ez-tree (MIT, Daniel Greenheck) et ses textures : écorces Poly Haven (CC0), feuilles et sol du dépôt d'ez-tree (MIT) |
| `js/library.js`, `js/library-works.js` | La bibliothèque : la pièce où Alkebu marche parmi les sous-verres gagnés (gris tant que le royaume dort), et la page éducative de chaque œuvre (textes et images dans `library-works.js`) |
| `js/audio.js` | Les sons, tous générés en code (Web Audio) |
| `js/score.js` | Les musiques de fond : la course de Dakar qui suit la pirogue, les boucles de Louga, du Baol et de Thiès, le vent, les oiseaux et la mer entre les défis |
| `js/share.js` | QR code pour rejoindre et alerte de nouvelle version |
| `serve.py` | Serveur local sans cache, ouvert au réseau, qui répond aux demandes par morceaux (sans quoi un iPhone ne lit pas la vidéo) |
| `assets/` | Portraits, décors, affiche et modèle 3D d'Alkebu (`alkebu.glb`, animation d'attente dans `alkebu-idle.glb`), film d'intro (`intro.mp4`), accueil en wolof (`welcome-wolof.mp3`) et voix des dialogues (`voice/`, une réplique par fichier, retrouvée par son texte dans `js/voices.js`) ; `assets/ref/` garde ses fiches |

Les images et le modèle 3D de `assets/` ont été générés avec Higgsfield (modèle et squelette Meshy ; plans du film avec Seedance 2.5, voix du grand-père, des dialogues et musique avec ElevenLabs). Les faits historiques et les phrases de sabar restent à faire vérifier par un griot ou un historien.
