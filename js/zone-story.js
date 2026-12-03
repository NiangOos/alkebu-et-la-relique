// The story of the Waalo zone (zone.html), described by data only: the grandfather's opening by the cracked relic,
// the kingdom's three episodes in the order history tells them, and the ending once the relic is freed.
//
// An episode says:
//   id        its éclat de mémoire's name of its own, kept in the saved zone once won (never rename one that has shipped)
//   year      when it happens, as told to the player
//   title     its name
//   shard     the name of the éclat it gives once won
//   at        where it happens in the zone, in metres from the relic: { x, z }, or { x, bank } for a spot
//             `bank` metres from the river's middle (negative: on the relic's side)
//   figure    who tells it: name (shown over the dialogue), look (a key of FIGURES in js/zone.js), face (a portrait, optional)
//   challenge which panel plays it (js/zone-challenges.js): "balance", "gates" or "rhythm"
//   bonus     the object (js/objects.js) that helps in it, and the line said when she carries it
//   intro     what is said before the challenge: [speaker, line] pairs
//   lost      what is said when the challenge is lost, before trying again
//   won       the story once it is won; the éclat flies to the relic after it
//   after     what the figure says when she talks to it again
//   early     what the figure says while an earlier episode is still to be lived
//
// The texts are drafts, for the review committee and the historian to read again before they ship:
// above all the trade on the river in 1659 and the Talaatay Nder in 1820, told to children with care.

export const GRANDPA = "Grand-père";

export const OPENING = [
	[GRANDPA, "Alkebu, ma petite-fille, approche. Regarde ce que je garde depuis si longtemps."],
	["Alkebu", "La relique de la famille ? Grand-père, elle est toute fêlée…"],
	[GRANDPA, "Nos griots l'ont portée de génération en génération. Elle garde la mémoire des royaumes du Sénégal."],
	[GRANDPA, "Mais l'Oubli s'est levé. Il a tout recouvert de gris : les couleurs, les chants, les histoires."],
	[GRANDPA, "Ici, c'est le Waalo, le royaume du fleuve. Sa part de la relique s'est brisée en trois éclats de mémoire."],
	[GRANDPA, "Chaque éclat dort dans un moment de son histoire. Va vivre ces moments, dans l'ordre, et rapporte-moi les éclats."],
	[GRANDPA, "Suis la colonne de lumière : elle te mène au premier, au bord du fleuve, en 1659."],
	["Alkebu", "J'y vais, grand-père. Je te ramènerai les trois éclats."],
];

// What the grandfather says when she comes back to him, by how far she has gone
export const GRANDPA_HINTS = {
	next: (ep) => [[GRANDPA, `Suis la colonne de lumière : ${ep.figure.name.charAt(0).toLowerCase() + ep.figure.name.slice(1)} t'attend, en ${ep.year}.`]],
	whole: [[GRANDPA, "Les trois éclats sont réunis ! Pose-les dans la relique, juste là, et libère-la."]],
	freed: [[GRANDPA, "Le Waalo respire de nouveau. Promène-toi, regarde : tout ce que tu as réveillé est là."]],
};

export const EPISODES = [
	{
		id: "waalo-comptoir",
		year: "1659",
		title: "Le comptoir du fleuve",
		shard: "Le comptoir du fleuve",
		at: { x: 60, bank: -10 },
		figure: { name: "L'envoyé du Brak", look: "envoy" },
		challenge: "balance",
		bonus: { object: "waalo-calebasse", line: ["L'envoyé du Brak", "Tu portes une calebasse ? Parfait : elle nous servira de mesure. Avec elle, tu verras ce que vaut chaque marchandise."] },
		intro: [
			["L'envoyé du Brak", "Bienvenue, voyageuse. Tu arrives en 1659, au bord du grand fleuve."],
			["L'envoyé du Brak", "Des marchands venus de France veulent bâtir un fort sur l'île de Ndar, tout près d'ici. Ils l'appelleront Saint-Louis."],
			["L'envoyé du Brak", "L'île est au Waalo. Le Brak, notre roi, est d'accord, s'ils paient chaque année la coutume et si les échanges sont justes."],
			["L'envoyé du Brak", "Aide-moi à peser les marchandises. Sur la balance, notre côté doit valoir exactement ce que le marchand propose."],
			["Alkebu", "Une balance bien droite… Je m'en occupe."],
		],
		lost: [],
		won: [
			["L'envoyé du Brak", "La balance est droite : le Waalo n'a rien perdu, le marchand non plus."],
			["L'envoyé du Brak", "Saint-Louis grandira sur son île. Elle deviendra une grande ville du fleuve, de commerce et de rencontres."],
			["L'envoyé du Brak", "Mais sache-le : sur ce fleuve, on n'a pas échangé que des peaux et de la gomme. Des hommes, des femmes et des enfants ont été vendus. C'est une page sombre, qu'on ne doit pas oublier."],
			["L'envoyé du Brak", "Prends cet éclat de mémoire. Le suivant t'attend à Nder, la capitale du Waalo, en 1820."],
		],
		after: [["L'envoyé du Brak", "Un échange juste, c'est une balance droite. Garde ça en tête, toujours."]],
		early: [],
	},
	{
		id: "waalo-nder",
		year: "1820",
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
	[GRANDPA, "Le comptoir du fleuve, les femmes de Nder, la reine Ndaté Yalla : leur mémoire vit de nouveau, parce que tu l'as portée."],
	[GRANDPA, "Mais la relique a d'autres morceaux, dans d'autres royaumes. L'Oubli recouvre encore le Cayor…"],
	["Alkebu", "Alors on continue. Je suis prête."],
];

// The painted portraits, by speaker
export const FACES = {
	"Alkebu": "assets/portrait-alkebu.webp",
	[GRANDPA]: "assets/portrait-griot.webp",
	"Ndaté Yalla Mbodj": "assets/portrait-ndate.webp",
};
