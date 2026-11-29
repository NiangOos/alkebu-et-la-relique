// Senegal's 14 regions, simplified like the pieces of a relic.
// Corners are in longitude / latitude and named once, so neighbouring pieces share their borders.

const P = {
	dk1: [-17.53, 14.75], dk2: [-17.42, 14.66], dk3: [-17.17, 14.69], dk4: [-17.15, 14.81], dk5: [-17.36, 14.8],
	kay: [-17.08, 14.95], tn: [-16.86, 15.17], tni: [-16.48, 15.15], mbo: [-16.98, 14.42], joal: [-16.85, 14.15],
	tf: [-16.63, 14.27], tdf: [-16.45, 14.47], tdd: [-16.4, 14.85],
	dl1: [-16.0, 15.22], dl2: [-15.55, 15.02], dkf: [-15.55, 14.55], dfk: [-16.0, 14.36],
	fk: [-15.95, 14.05], sal: [-16.76, 13.9], kk: [-15.25, 14.2], kf1: [-15.2, 14.92],
	j1: [-14.5, 14.85], kt: [-14.3, 14.3],
	g1: [-16.57, 13.59], g2: [-16.1, 13.6], g3: [-15.4, 13.75], g4: [-14.6, 13.75], g5: [-13.8, 13.6],
	g6: [-13.8, 13.4], g7: [-14.6, 13.4], g8: [-15.4, 13.25], g9: [-16.1, 13.2], g10: [-16.75, 13.15],
	lg1: [-16.68, 15.45], lsc: [-16.57, 15.68], ls1: [-16.0, 15.7], ls2: [-15.2, 15.85], lsm: [-14.4, 15.8], lm: [-14.3, 15.3],
	sl: [-16.5, 16.05], sl2: [-16.45, 16.35], ros: [-15.8, 16.5], dag: [-15.5, 16.52], pod: [-14.96, 16.66], sl3: [-14.35, 16.6], sm: [-14.0, 16.3],
	// The river's bends between Saint-Louis and Dagana, and where the Waalo ended upstream (the Fouta began past Dagana)
	r1: [-16.2, 16.42], r2: [-15.66, 16.44], wl: [-15.4, 15.74],
	// Where the Baol reached the Petite-Côte, between the Diander and the Sine
	bw1: [-16.6, 14.53],
	mt1: [-13.25, 15.65], mt2: [-12.9, 15.2], mtt: [-13.6, 14.9],
	bak: [-12.45, 14.9], fal1: [-12.2, 14.55], fal2: [-11.8, 14.1], tke: [-11.6, 13.5], kt2: [-12.8, 13.2], kt3: [-12.9, 12.6], tgk: [-13.7, 12.65],
	ke1: [-11.4, 13.0], ke2: [-11.4, 12.4], ke3: [-12.1, 12.4],
	ks: [-15.25, 12.68], sz: [-16.05, 12.62], zg1: [-16.4, 12.4], zg2: [-16.78, 12.38], zg3: [-16.8, 12.85],
};

const corners = (list) => list.split(" ").map((k) => P[k]);

// challenge: music, strategy, puzzle, skill, explore
// name: the old kingdom that stood on each of today's regions (the id keeps the modern region).
// Diander, Ndoukoumane, Bambouk, Kasa and the Lebu country are approximate and still need a historian's check.
// The first three follow the old kingdoms more closely: the Waalo holds the river delta up to Dagana, the Cayor is the
// coastal kingdom (the Djolof inland, around Linguère, was never its own and goes with the Fouta piece), and the Baol
// reaches the sea on the Petite-Côte.
export const REGIONS = [
	{ id: "saintlouis", name: "Waalo", the: "le Waalo", ground: "#dcb866", border: corners("lsc ls1 wl dag r2 ros r1 sl2 sl"), spot: [-16.05, 16.12], decor: ["palm", "palm", "hut", "hut", "dune", "reeds", "reeds"], challenge: "music", figure: "Ndaté Yalla Mbodj", teaser: "Une reine dort dans la pierre. Seul le sabar la réveille." },
	{ id: "louga", name: "Cayor", the: "le Cayor", ground: "#e7a04f", border: corners("tn tni dl1 dl2 wl ls1 lsc lg1"), spot: [-15.9, 15.45], decor: ["dune", "dune", "baobab", "hut", "acacia"], challenge: "strategy", figure: "Lat Dior et Malaw", teaser: "Un cavalier attend sur une dune le bon moment pour charger." },
	{ id: "matam", name: "Fouta-Toro", the: "le Fouta-Toro", ground: "#cfa96c", border: corners("dl2 kf1 j1 mtt mt2 mt1 sm sl3 pod dag wl"), decor: ["hut", "baobab", "rock"], challenge: "strategy", figure: "Thierno Souleymane Baal", teaser: "Le fleuve se retire : sème le walo au bon moment." },
	{ id: "tamba", name: "Boundou", the: "le Boundou", ground: "#a7c25c", border: corners("j1 kt g4 g5 g6 tgk kt3 kt2 tke fal2 fal1 bak mt2 mtt"), decor: ["acacia", "baobab", "acacia"], challenge: "explore", figure: "Le garde du Niokolo-Koba", teaser: "Des animaux dans les hautes herbes. Photographie-les sans les effrayer." },
	{ id: "kedougou", name: "Bambouk", the: "le Bambouk", ground: "#62a34c", border: corners("tke ke1 ke2 ke3 kt3 kt2"), decor: ["hill", "acacia", "rock"], challenge: "skill", figure: "L'ancienne du village bédik", teaser: "Fais tourner la calebasse : le sable part, l'or reste." },
	{ id: "kolda", name: "Fouladou", the: "le Fouladou", ground: "#7fb656", border: corners("g7 g6 tgk ks g8"), decor: ["acacia", "hut", "baobab"], challenge: "skill", figure: "Moussa Molo Baldé", teaser: "Le troupeau s'est dispersé. Ramène-le dans l'enclos." },
	{ id: "sedhiou", name: "Kaabu", the: "le Kaabu", ground: "#5ea95c", border: corners("g8 ks sz g9"), decor: ["palm", "acacia", "hut"], challenge: "music", figure: "Le jali du Kaabu", teaser: "Une kora désaccordée attend l'oreille juste." },
	{ id: "ziguinchor", name: "Kasa", the: "le Kasa", ground: "#47a057", border: corners("g9 sz zg1 zg2 zg3 g10"), decor: ["palm", "palm", "hut"], challenge: "strategy", figure: "Aline Sitoé Diatta", teaser: "La marée salée monte. Ferme les digues des rizières." },
	{ id: "fatick", name: "Sine", the: "le Sine", ground: "#93c06c", border: corners("joal sal g1 g2 fk dfk tdf tf"), decor: ["baobab", "palm", "hut"], challenge: "skill", figure: "Le champion de lutte", teaser: "Les tambours de la lutte appellent le champion." },
	{ id: "kaolack", name: "Saloum", the: "le Saloum", ground: "#e2d3a6", border: corners("dfk fk g2 g3 kk dkf"), decor: ["salt", "salt", "baobab"], challenge: "strategy", figure: "La récolteuse de sel", teaser: "Le soleil fait le sel. Récolte-le au bon moment." },
	{ id: "kaffrine", name: "Ndoukoumane", the: "le Ndoukoumane", ground: "#cc9358", border: corners("dkf kk g3 g4 kt j1 kf1 dl2"), decor: ["stones", "baobab", "baobab"], challenge: "music", figure: "La gardienne des pierres", teaser: "Des pierres debout qui chantent depuis plus de mille ans." },
	{ id: "diourbel", name: "Baol", the: "le Baol", ground: "#dba65d", border: corners("tdd bw1 mbo joal tf tdf dfk dkf dl2 dl1 tni"), decor: ["baobab", "hut", "field", "baobab", "field"], challenge: "puzzle", figure: "Le poète du wolofal", teaser: "Des lettres anciennes à retrouver, une à une." },
	{ id: "thies", name: "Diander", the: "le Diander", ground: "#ccb86c", border: corners("dk3 mbo bw1 tdd tni tn kay dk4"), decor: ["baobab", "hut", "palm"], challenge: "puzzle", figure: "Senghor et la tapisserie", teaser: "Un motif à tisser, fil après fil." },
	{ id: "dakar", name: "Pays lébou", the: "le pays lébou", labelShift: [-9, 0], spot: [-17.356, 14.733], ground: "#e9c47c", border: corners("dk1 dk2 dk3 dk4 dk5"), decor: ["house", "house", "palm"], challenge: "skill", figure: "Le pêcheur lébou", teaser: "Ramène la pirogue à travers les vagues." },
];

export const CHALLENGES = {
	music: { label: "Défi musical", icon: "♪" },
	strategy: { label: "Défi de stratégie", icon: "♞" },
	puzzle: { label: "Énigme", icon: "✦" },
	skill: { label: "Défi d'adresse", icon: "≈" },
	explore: { label: "Exploration", icon: "⌖" },
};

// The demo order: one region open at the start, the next one unlocked by the first
export const ORDER = ["saintlouis", "louga", "diourbel", "thies", "dakar", "fatick", "kaolack", "kaffrine", "ziguinchor", "sedhiou", "kolda", "kedougou", "tamba", "matam"];

// Longitude / latitude to world units: x to the east, -z to the north
export const SCALE = 30;
const LON0 = -14.45;
const LAT0 = 14.5;
const COS = Math.cos((LAT0 * Math.PI) / 180);
export const project = ([lon, lat]) => ({ x: (lon - LON0) * SCALE * COS, z: -(lat - LAT0) * SCALE });
