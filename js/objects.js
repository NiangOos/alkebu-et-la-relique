// The objects Alkebu keeps, described by data only (roadmap, "Les objets"): each one tied to something real,
// found in a zone, useful, and explained on its card in the bag (later, in the library).
//
// An object says:
//   id       a name of its own, kept in the saved game once found (never rename one that has shipped)
//   kingdom  the region it belongs to (js/regions.js)
//   kind     "héros" (a hero's object: a bonus in a challenge) or "trésor" (a treasure of everyday life)
//   name     with its article, as said in a sentence ("le sabar")
//   era      when it belongs, as told to the player
//   where    a hint for finding it, shown in the bag while it is still missing
//   about    its card: what it is, who made it and how, said to a child
//   use      what it does in the game, once found
//   icon     its drawing in the bag and on its card (SVG, 64 × 64)
//
// The texts are drafts, for the review committee to read again before they ship.

const ICONS = {
	sabar: `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M22 8h20l-3 18 5 30H20l5-30z" fill="#a8652f" stroke="#3b2414" stroke-width="2.5" stroke-linejoin="round"/><ellipse cx="32" cy="8" rx="10" ry="3.5" fill="#f1dfb8" stroke="#3b2414" stroke-width="2.5"/><path d="M24 12l4 14M30 12l1 14M36 12l-2 14M40 12l-4 14" stroke="#f1dfb8" stroke-width="1.5"/><path d="M23 40h18M22 47h20" stroke="#5a3519" stroke-width="2"/><path d="M48 6l-8 10" stroke="#3b2414" stroke-width="3" stroke-linecap="round"/></svg>`,
	calebasse: `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M8 26h48c0 16-11 28-24 28S8 42 8 26z" fill="#d9a64a" stroke="#3b2414" stroke-width="2.5" stroke-linejoin="round"/><ellipse cx="32" cy="26" rx="24" ry="6" fill="#f3dca0" stroke="#3b2414" stroke-width="2.5"/><path d="M14 36c6 3 30 3 36 0M18 44c5 2 23 2 28 0" stroke="#8a5a22" stroke-width="2" fill="none"/></svg>`,
	pagne: `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M10 14h44v36H10z" fill="#f4ead2" stroke="#3b2414" stroke-width="2.5" stroke-linejoin="round"/><path d="M20 14v36M31 14v36M42 14v36" stroke="#3b2414" stroke-width="1.2"/><path d="M10 20h10M20 26h11M31 20h11M42 26h12M10 32h10M20 38h11M31 32h11M42 38h12M10 44h10M31 44h11" stroke="#2c4f8f" stroke-width="5"/></svg>`,
};

export const OBJECTS = [
	{
		id: "waalo-sabar",
		kingdom: "saintlouis",
		kind: "héros",
		name: "le sabar",
		era: "Le sabar de Ndaté Yalla, XIXe siècle",
		where: "Il attend entre les cases du village.",
		about: "Le sabar est un grand tambour wolof, taillé dans un seul tronc et couvert d'une peau de chèvre tendue par des chevilles. On le joue avec une main et une baguette. Il rythme les fêtes, les mariages, les luttes, et chaque rythme a son sens.",
		use: "Son rythme te guide : une flèche bat comme le tambour et montre où l'histoire continue. Au défi du sabar, il pardonne deux fausses notes de plus.",
		icon: ICONS.sabar,
	},
	{
		id: "waalo-calebasse",
		kingdom: "saintlouis",
		kind: "trésor",
		name: "la calebasse",
		era: "Depuis des siècles, et encore aujourd'hui",
		where: "Quelqu'un l'a laissée au bord du fleuve.",
		about: "La calebasse est le fruit d'une plante grimpante. Une fois sec, on le coupe et on le vide : il devient un bol, une louche ou un récipient pour l'eau, le lait ou le couscous. On en fait aussi des instruments, comme la kora.",
		use: "À la fête du Brak, les chanteuses en font un tambour et tiennent le rythme avec toi : chaque fausse note te coûte moitié moins.",
		icon: ICONS.calebasse,
	},
	{
		id: "waalo-pagne",
		kingdom: "saintlouis",
		kind: "trésor",
		name: "le pagne tissé",
		era: "Depuis des siècles, et encore aujourd'hui",
		where: "Il sèche à l'ouest, loin du village.",
		about: "Le tisserand tisse de longues bandes étroites sur un métier à pédales, puis on les coud côte à côte pour faire un pagne. Les couleurs et les motifs disent d'où il vient et pour quelle occasion on le porte.",
		use: "Alkebu le porte noué à la taille, à la manière du Waalo.",
		icon: ICONS.pagne,
	},
];

export const objectsOf = (kingdom) => OBJECTS.filter((o) => o.kingdom === kingdom);
export const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
