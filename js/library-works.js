// The works of the library, one per kingdom woken in the demo, each with its short learning page.
// The facts follow what the statues and the griot tell in the game; like them, they are still to be
// checked by a griot or a historian.
//   images: the sous-verre first (it hangs on the wall), then what goes with it
//   story: the story in short; dates: what to remember; word: a word to learn;
//   know: did you know; challenge: what the challenge stood for

export const WORKS = {
	saintlouis: {
		title: "Ndaté Yalla Mbodj, linguère du Waalo",
		place: "Saint-Louis, au bord du fleuve Sénégal",
		images: [
			{ src: "assets/backdrop-saintlouis.webp", caption: "Le sous-verre : Saint-Louis, ses maisons à balcons, le pont et les pirogues du fleuve" },
			{ src: "assets/portrait-ndate.webp", caption: "Ndaté Yalla Mbodj", portrait: true },
		],
		story: [
			"Le Waalo était un royaume wolof installé le long du fleuve Sénégal, autour de Saint-Louis.",
			"Au milieu du XIXe siècle, il était gouverné par Ndaté Yalla Mbodj, qui portait le titre de linguère. Quand les troupes coloniales françaises ont voulu prendre le fleuve et ses terres, elle a refusé de céder.",
			"Le Waalo a fini par être conquis, mais le courage de sa reine est resté dans les mémoires. Aujourd'hui, partout au Sénégal, des femmes dirigent, créent et décident avec la même force.",
		],
		dates: [
			["Vers 1810", "naissance de Ndaté Yalla Mbodj"],
			["1846", "elle devient linguère et gouverne le Waalo"],
			["1855", "les troupes du gouverneur Faidherbe s'emparent du royaume"],
		],
		word: ["Linguère", "le titre de la reine, la grande dame du royaume wolof."],
		know: "Saint-Louis a été fondée en 1659 sur une île du fleuve. Elle a longtemps été la capitale du Sénégal, avant Dakar, et sa vieille ville est inscrite au patrimoine mondial de l'UNESCO.",
		challenge: "Le sabar : le tambour wolof qu'on frappe d'une main et d'une baguette. Il rythme les fêtes, les danses et les grands moments de la vie.",
	},
	louga: {
		title: "Lat Dior, damel du Cayor",
		place: "Louga, au cœur du Cayor",
		images: [
			{ src: "assets/backdrop-louga.webp", caption: "Le sous-verre : les baobabs et les cases du Cayor, et le train qui passe au loin" },
			{ src: "assets/portrait-latdior.webp", caption: "Lat Dior et son cheval Malaw", portrait: true },
		],
		story: [
			"Le Cayor était un grand royaume wolof, entre Saint-Louis et Dakar. Son roi portait le titre de damel.",
			"Lat Dior Ngoné Latyr Diop en est devenu le damel au XIXe siècle. Les Français voulaient faire passer un chemin de fer à travers ses terres, sans son accord : le train devait emporter l'arachide jusqu'aux ports, et ouvrait le royaume à la conquête.",
			"Lat Dior s'y est opposé jusqu'au bout. Il est tombé au combat à Dékheulé, avec Malaw, son cheval fidèle.",
		],
		dates: [
			["1842", "naissance de Lat Dior"],
			["1862", "il devient damel du Cayor"],
			["1885", "ouverture du train entre Dakar et Saint-Louis"],
			["26 octobre 1886", "il tombe à la bataille de Dékheulé"],
		],
		word: ["Damel", "le titre du roi du Cayor."],
		know: "Partout au Sénégal, des écoles et des rues portent le nom de Lat Dior, comme le grand stade de Thiès. Malaw, son cheval, est resté célèbre dans les récits des griots.",
		challenge: "Le chemin de Malaw : le guider jusqu'à Lat Dior sans se faire voir des soldats, en passant le rail au bon moment.",
	},
	diourbel: {
		title: "Serigne Moussa Ka, poète du wolofal",
		place: "Diourbel, au cœur du Baol",
		images: [{ src: "assets/backdrop-diourbel.webp", caption: "Le sous-verre : le Baol, ses champs en rangs, ses sacs et ses pyramides d'arachides" }],
		story: [
			"Le Baol était un royaume wolof au centre du Sénégal. Son roi portait le titre de teeñ.",
			"C'est une terre de cultivateurs : au temps des colonies, ses arachides partaient en train jusqu'au port de Dakar, puis en bateau vers la France.",
			"C'est aussi une terre de poètes. Serigne Moussa Ka a écrit de longs poèmes en wolofal, pour que chacun puisse lire et chanter dans sa propre langue. Une langue qu'on écrit ne s'oublie pas.",
		],
		dates: [
			["1887", "Cheikh Ahmadou Bamba fonde la ville de Touba"],
			["1912 à 1927", "Cheikh Ahmadou Bamba vit sous surveillance à Diourbel"],
			["Aujourd'hui", "chaque année, des millions de pèlerins viennent à Touba pour le Magal"],
		],
		word: ["Wolofal", "le wolof écrit avec l'alphabet arabe. On parle aussi d'« ajami »."],
		know: "Le baobab garde l'eau dans son tronc pour la saison sèche. Son fruit s'appelle le pain de singe.",
		challenge: "La mémoire du poète : répondre à ses énigmes sur le Baol pour rallumer ses lettres une à une.",
	},
	thies: {
		title: "Senghor et la tapisserie de Thiès",
		place: "Thiès, dans le Diander",
		images: [
			{ src: "assets/backdrop-thies.webp", caption: "Le sous-verre : les métiers à tisser de la manufacture, et la gare de Thiès" },
			{ src: "assets/tapestry-thies.webp", caption: "La tapisserie que tu as reconstituée", square: true },
			{ src: "assets/portrait-lissiere.webp", caption: "La lissière de Thiès", portrait: true },
		],
		story: [
			"Léopold Sédar Senghor est né à Joal en 1906. Poète, il a chanté la négritude : la fierté des cultures noires.",
			"En 1960, il est devenu le premier président du Sénégal indépendant. Il voulait que les artistes aient toute leur place : en 1966, une manufacture de tapisserie a ouvert à Thiès.",
			"Les lissiers y tissent à la main, fil après fil, en suivant le carton d'un peintre. Une seule tapisserie peut demander des mois de travail, et elles voyagent dans le monde entier.",
		],
		dates: [
			["1906", "naissance de Senghor à Joal"],
			["1960 à 1980", "il est le premier président du Sénégal"],
			["1966", "ouverture de la manufacture de Thiès"],
			["1983", "il est le premier Africain élu à l'Académie française"],
		],
		word: ["Carton", "le modèle peint par l'artiste, que le lissier suit pour tisser."],
		know: "Thiès est une grande ville du train, sur la ligne entre Dakar et Saint-Louis : on la surnomme la « cité du rail ».",
		challenge: "Le taquin de la tapisserie : faire glisser les carrés dans la case vide jusqu'à retrouver le carton du peintre.",
	},
	dakar: {
		title: "Les Lébous, pêcheurs de la presqu'île",
		place: "Dakar, sur la presqu'île du Cap-Vert",
		images: [
			{ src: "assets/backdrop-dakar.webp", caption: "Le sous-verre : les pirogues sur la plage, la barre, et le phare des Mamelles" },
			{ src: "assets/portrait-pecheur.webp", caption: "Le pêcheur lébou", portrait: true },
		],
		story: [
			"Les Lébous vivent sur la presqu'île où se trouve Dakar, dans des villages comme Yoff, Ngor, Ouakam ou Hann. Ce sont de grands pêcheurs.",
			"À la fin du XVIIIe siècle, ils se sont libérés du Cayor et ont gouverné eux-mêmes leur pays, avec Dial Diop.",
			"Chaque pirogue est peinte à la main, avec ses couleurs, son nom et ses porte-bonheur. Pour rentrer au village, les pêcheurs doivent passer la barre : là où les vagues se brisent avant la plage. La pêche nourrit encore le Sénégal aujourd'hui.",
		],
		dates: [
			["Fin du XVIIIe siècle", "avec Dial Diop, les Lébous se libèrent du Cayor"],
			["1857", "les Français s'installent à Dakar"],
			["1960", "Dakar devient la capitale du Sénégal indépendant"],
		],
		word: ["Gaal", "la pirogue, en wolof."],
		know: "La pointe des Almadies, sur la presqu'île de Dakar, est le point le plus à l'ouest de toute l'Afrique continentale.",
		challenge: "La barre de Yoff : ramener la pirogue à la plage, entre les rochers et par-dessus les vagues, avec assez de poissons.",
	},
};
