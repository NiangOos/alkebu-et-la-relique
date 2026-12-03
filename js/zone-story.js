// The story of the Waalo zone (zone.html), described by data only: the grandfather's opening by the cracked relic,
// the kingdom's three episodes in the order history tells them, and the ending once the relic is freed.
//
// An episode says:
//   id        its éclat de mémoire's name of its own, kept in the saved zone once won (never rename one that has shipped)
//   year      when it happens, as told to the player (on the end card)
//   when      the same, inside a sentence ("en 1820")
//   title     its name
//   shard     the name of the éclat it gives once won
//   at        where it happens in the zone, in metres from the relic: { x, z }, or { x, bank } for a spot
//             `bank` metres from the river's middle (negative: on the relic's side)
//   figure    who tells it: name (shown over the dialogue), look (a key of FIGURES in js/zone.js), face (a portrait, optional)
//   challenge what plays it: "chase" (in the zone itself, js/zone-chase.js), or a panel (js/zone-challenges.js):
//             "gates" or "rhythm"
//   risen     for the chase: what is said once the man of the waters has risen, before running after him
//   bonus     the object (js/objects.js) that helps in it, and the line said when she carries it
//   intro     what is said before the challenge: [speaker, line] pairs
//   lost      what is said when the challenge is lost, before trying again
//   won       the story once it is won; the éclat flies to the relic after it
//   after     what the figure says when she talks to it again
//   early     what the figure says while an earlier episode is still to be lived
//
// The texts are drafts, for the review committee and the historian to read again before they ship:
// above all the legend of Ndiadiane Ndiaye (told as a legend) and the Talaatay Nder in 1820, told to children with care.

export const GRANDPA = "Grand-père";

export const OPENING = [
	[GRANDPA, "Alkebu, ma petite-fille, approche. Regarde ce que je garde depuis si longtemps."],
	["Alkebu", "La relique de la famille ? Grand-père, elle est toute fêlée…"],
	[GRANDPA, "Nos griots l'ont portée de génération en génération. Elle garde la mémoire des royaumes du Sénégal."],
	[GRANDPA, "Mais l'Oubli s'est levé. Il a tout recouvert de gris : les couleurs, les chants, les histoires."],
	[GRANDPA, "Ici, c'est le Waalo, le royaume du fleuve. Sa part de la relique s'est brisée en trois éclats de mémoire."],
	[GRANDPA, "Chaque éclat dort dans un moment de son histoire. Va vivre ces moments, dans l'ordre, et rapporte-moi les éclats."],
	[GRANDPA, "Suis la colonne de lumière, tu la verras de partout : elle te mène au premier, au bord du fleuve, il y a très, très longtemps."],
	["Alkebu", "J'y vais, grand-père. Je te ramènerai les trois éclats."],
];

// What the grandfather says when she comes back to him, by how far she has gone
export const GRANDPA_HINTS = {
	next: (ep) => [[GRANDPA, `Suis la colonne de lumière : ${ep.figure.name.charAt(0).toLowerCase() + ep.figure.name.slice(1)} t'attend, ${ep.when}.`]],
	whole: [[GRANDPA, "Les trois éclats sont réunis ! Pose-les dans la relique, juste là, et libère-la."]],
	freed: [[GRANDPA, "Le Waalo respire de nouveau. Promène-toi, regarde : tout ce que tu as réveillé est là."]],
};

export const EPISODES = [
	{
		id: "waalo-ndiadiane",
		year: "Il y a très longtemps",
		when: "il y a très longtemps",
		title: "L'homme sorti des eaux",
		shard: "Le partage des eaux",
		at: { x: 60, bank: -11 },
		figure: { name: "Un pêcheur du fleuve", look: "fisher" },
		challenge: "chase",
		bonus: { object: "waalo-calebasse", line: ["Un pêcheur du fleuve", "Tu as une calebasse ? Ramasse les poissons d'or sur la rive en courant : dedans, chacun te donnera deux fois plus de temps."] },
		intro: [
			[null, "Le Waalo, il y a très longtemps. Une légende que les griots racontent encore."],
			["Un pêcheur du fleuve", "Regarde-les ! Depuis ce matin, les pêcheurs se disputent la pêche du jour. Chacun dit que le plus gros poisson est à lui."],
			["Alkebu", "Ils vont finir par se battre…"],
			["Un pêcheur du fleuve", "Attends… L'eau bouge. Quelque chose sort du fleuve !"],
		],
		// Once he has risen from the water, before the chase
		risen: [
			[null, "Un homme sort de l'eau. Sans un mot, il partage le poisson en parts égales, une pour chacun. La dispute s'arrête net."],
			["Un pêcheur du fleuve", "Il replonge ! Personne ne sait qui il est. Suis-le le long du fleuve : là où l'eau s'allume, il va reparaître. Cours !"],
		],
		lost: [["Un pêcheur du fleuve", "Il a disparu sous l'eau… Ne te décourage pas : il remonte toujours au même endroit. On recommence !"]],
		won: [
			["L'homme des eaux", "Tu cours vite, petite. Personne n'avait jamais réussi à me suivre."],
			["Un pêcheur du fleuve", "Le Brak, le roi du Waalo, est arrivé en courant. En le voyant, il s'est écrié : « Ndiadiane ! », comme on dit « Incroyable ! »."],
			["Ndiadiane Ndiaye", "Le nom m'est resté : Ndiadiane Ndiaye. Plus tard, j'ai réuni les pays wolof en un grand royaume, le Djolof."],
			["Ndiadiane Ndiaye", "Souviens-toi de ce jour : un chef, c'est d'abord quelqu'un qui partage avec justice."],
			["Un pêcheur du fleuve", "C'est une légende, Alkebu, mais on la raconte depuis des siècles. Prends cet éclat : le suivant t'attend à Nder, en 1820."],
		],
		after: [["Un pêcheur du fleuve", "Maintenant, on partage la pêche en parts égales. Comme l'homme des eaux nous l'a appris."]],
		early: [],
	},
	{
		id: "waalo-nder",
		year: "1820",
		when: "en 1820",
		title: "Le mardi de Nder",
		shard: "La mémoire de Nder",
		at: { x: 72, z: -68 },
		figure: { name: "Une gardienne de Nder", look: "guardian" },
		challenge: "gates",
		bonus: null,
		intro: [
			[null, "Nder, capitale du Waalo. Un mardi de l'année 1820."],
			["Une gardienne de Nder", "Vite, approche ! Le Brak est parti avec ses guerriers, et des cavaliers venus du nord arrivent pour piller la ville."],
			["Une gardienne de Nder", "Nous, les femmes de Nder, avons mis les habits des guerriers. Nous défendrons les portes de la palissade."],
			["Une gardienne de Nder", "Pendant ce temps, les deux petites princesses, Ndjeumbeut et Ndaté Yalla, doivent fuir en pirogue sur le fleuve."],
			["Une gardienne de Nder", "Quand un nuage de poussière approche d'une porte, touche cette porte : une gardienne ira la tenir fermée. Nous sommes trois. Tiens jusqu'au départ de la pirogue."],
			["Alkebu", "Je surveille les portes."],
		],
		lost: [["Une gardienne de Nder", "Trop de portes sont restées ouvertes. Reprends ton souffle : les princesses ont encore besoin de temps."]],
		won: [
			["Une gardienne de Nder", "La pirogue est partie : les princesses sont à l'abri."],
			["Une gardienne de Nder", "Les femmes de Nder ont tenu jusqu'au bout. Elles ont refusé de devenir captives, et beaucoup y ont laissé la vie."],
			["Une gardienne de Nder", "Chaque année, on se souvient d'elles : c'est le Talaatay Nder, le mardi de Nder."],
			["Une gardienne de Nder", "La petite Ndaté Yalla a grandi. Elle est devenue reine. Va la retrouver au village : nous sommes en 1855."],
		],
		after: [["Une gardienne de Nder", "On se souvient des femmes de Nder. Garde leur courage avec toi."]],
		early: [["Une gardienne de Nder", "Pas encore, petite. L'histoire du Waalo se vit dans l'ordre : va d'abord au bord du fleuve."]],
	},
	{
		id: "waalo-sabar",
		year: "1855",
		when: "en 1855",
		title: "Le sabar de la linguère",
		shard: "Le rythme du sabar",
		at: { x: -45, z: -31 },
		figure: { name: "Le griot du village", look: "griot" },
		challenge: "rhythm",
		bonus: { object: "waalo-sabar", line: ["Le griot du village", "Tu as trouvé le sabar de la reine ! Joue avec lui : il pardonne deux fausses notes de plus."] },
		intro: [
			["Alkebu", "Une statue de pierre… C'est la petite Ndaté Yalla, devenue grande ?"],
			["Le griot du village", "Oui. C'est Ndaté Yalla Mbodj, linguère du Waalo. Nous sommes en 1855."],
			["Le griot du village", "Des troupes venues de Saint-Louis veulent prendre le royaume. La reine refuse de céder. Mais l'Oubli l'a changée en pierre."],
			["Le griot du village", "Le sabar parle, Alkebu. Je joue un rythme, tu me le rejoues. Si le rythme revient, la reine se réveillera."],
			["Alkebu", "J'écoute, et je réponds."],
		],
		lost: [["Le griot du village", "Le rythme s'est perdu. Ce n'est rien : écoute bien, et on reprend depuis le début."]],
		won: [
			["Ndaté Yalla Mbodj", "Ce rythme… Je l'entendais quand j'étais petite, à Nder."],
			["Ndaté Yalla Mbodj", "Je suis Ndaté Yalla Mbodj, linguère du Waalo. J'ai défendu mon royaume face au gouverneur de Saint-Louis, et je n'ai pas baissé la tête."],
			["Ndaté Yalla Mbodj", "Le Waalo a fini par être pris. Mais aujourd'hui encore, des femmes dirigent, créent et décident au Sénégal. Elles portent la même force."],
			["Ndaté Yalla Mbodj", "Prends le dernier éclat, Alkebu. Ton grand-père t'attend près de la relique."],
		],
		after: [["Ndaté Yalla Mbodj", "Le rythme est en toi. Va libérer la relique."]],
		early: [["Le griot du village", "La reine dort encore, et ce n'est pas son heure. Va d'abord vivre ce qui s'est passé avant elle."]],
	},
];

// Once the colour is back: the grandfather by the relic, then the card that ends the zone
export const ENDING = [
	[GRANDPA, "Tu as réussi, Alkebu. Regarde : le Waalo a retrouvé ses couleurs."],
	["Alkebu", "Les oiseaux, les gens du village… Tout revient !"],
	[GRANDPA, "L'homme sorti des eaux, les femmes de Nder, la reine Ndaté Yalla : leur mémoire vit de nouveau, parce que tu l'as portée."],
	[GRANDPA, "Mais la relique a d'autres morceaux, dans d'autres royaumes. L'Oubli recouvre encore le Cayor…"],
	["Alkebu", "Alors on continue. Je suis prête."],
];

// The painted portraits, by speaker
export const FACES = {
	"Alkebu": "assets/portrait-alkebu.webp",
	[GRANDPA]: "assets/portrait-griot.webp",
	"Ndaté Yalla Mbodj": "assets/portrait-ndate.webp",
};
