// The episodes: each challenge of the game, described by data only.
// Adding one means adding an entry here, not touching the engine (js/main.js) or the challenges' code.
//
// An episode says:
//   id        a name of its own, kept in the saved game once won (never rename one that has shipped)
//   kingdom   the region it happens in (js/regions.js). A kingdom wakes once all its episodes are won,
//             played in the order they come in this list
//   year      when the story happens, as told to the player
//   title     its name, shown when a kingdom has more than one episode
//   shard     the éclat de mémoire it gives once won, by its name. A kingdom's éclats rebuild its piece of the relic
//   engine    which challenge plays it:
//               "sabar"  the rhythm game (music.js)
//               "board"  the board where Malaw slips past the soldiers (strategy.js)
//               "riddles" walk to the tablet of the right answer (poet.js)
//               "loom"   the sliding tapestry (tapestry.js)
//               "pirogue" the run through the surf bar (pirogue.js)
//   settings  what the engine plays, each one optional (the engine's own content otherwise):
//               board:   levels   the boards, as in board-logic.js
//               riddles: riddles, perGame, toWin, toLose   as in riddles.js
//               loom:    time     seconds on the clock
//               pirogue: fish     golden fish to bring back
//   backdrop  how far behind the scene the kingdom's painted flat stands, in metres
//   intro     what is said at the statue before the challenge: [speaker, line] pairs
//   retry     what is said when she comes back after quitting or losing: indices into intro, or lines of its own
//   lost      what is said when the challenge is lost (the riddles can be)
//   won       the figure's story once the challenge is won
//   after     what the figure says when she talks to it again later
//   reward    the line under the "kingdom is woken" banner, from the challenge's results
//   next      where the car rapide takes her once the kingdom wakes: a kingdom's id, or "library" for the end of the demo.
//             Only the kingdom's last episode needs one: between two episodes she stays at the statue
//
// The voices are found by the text of each line (js/voices.js): a new line is silent until its clip is recorded.
import { INTRO as POET_INTRO, WIN as POET_WIN, LOSE as POET_LOSE } from "./riddles.js";

// The poet stays unnamed until his letters come back: the name is the reward
const POET_FIGURE = "Le poète du wolofal";
const plural = (n, word) => `${n} ${word}${n > 1 ? "s" : ""}`;

export const EPISODES = [
	{
		id: "waalo-sabar",
		kingdom: "saintlouis",
		year: "XIXe siècle",
		title: "Le sabar de la linguère",
		shard: "Le rythme du sabar",
		engine: "sabar",
		settings: {},
		backdrop: 9,
		intro: [
			["Alkebu", "Une statue... On dirait qu'elle me regarde."],
			["Le griot de la relique", "Elle dort depuis longtemps. C'est Ndaté Yalla Mbodj, la dernière grande reine du Waalo."],
			["Le griot de la relique", "Elle a tenu tête aux troupes venues prendre son royaume. Son histoire s'est endormie avec elle."],
			["Le griot de la relique", "Joue le sabar. Tant que tu gardes le rythme, la musique vit et la pierre se réchauffe."],
			["Alkebu", "Je suis prête."],
		],
		retry: [3],
		won: [
			["Ndaté Yalla Mbodj", "Merci, petite. Ton sabar m'a rendu ma voix."],
			["Ndaté Yalla Mbodj", "Je suis Ndaté Yalla Mbodj, linguère du Waalo. Au dix-neuvième siècle, j'ai gouverné ce royaume au bord du fleuve."],
			["Ndaté Yalla Mbodj", "Quand les troupes coloniales sont venues prendre nos terres, j'ai refusé de céder. Je n'ai pas baissé la tête."],
			["Ndaté Yalla Mbodj", "Aujourd'hui, à Saint-Louis et partout au Sénégal, des femmes dirigent, créent et décident. Elles portent la même force."],
			["Ndaté Yalla Mbodj", "Garde ce rythme, Alkebu. Il t'ouvrira la route du Cayor."],
			["Alkebu", "Le Cayor... Je crois que la relique m'appelle là-bas."],
		],
		after: [["Ndaté Yalla Mbodj", "Le rythme est en toi maintenant. Le Cayor t'attend."]],
		reward: (s) => `${s.perfect} parfaits sur ${s.total} frappes`,
		next: "louga",
	},
	{
		id: "cayor-malaw",
		kingdom: "louga",
		year: "1886",
		title: "Malaw rejoint son cavalier",
		shard: "Le pas de Malaw",
		engine: "board",
		settings: {},
		backdrop: 11,
		intro: [
			["Alkebu", "Un cavalier de pierre... et son cheval."],
			["Le griot de la relique", "C'est Lat Dior, damel du Cayor, sur Malaw, son cheval. Ils ne se quittaient jamais."],
			["Le griot de la relique", "Lat Dior s'est opposé au chemin de fer qui devait traverser son royaume."],
			["Le griot de la relique", "Aide Malaw à rejoindre son cavalier. Les soldats regardent droit devant eux : passe sur leurs côtés ou derrière eux."],
			["Le griot de la relique", "Et méfie-toi du train. Il faut choisir le bon moment."],
		],
		retry: [3, 4],
		won: [
			["Lat Dior", "Malaw ! Mon fidèle compagnon. Merci, petite."],
			["Lat Dior", "Je suis Lat Dior Ngoné Latyr Diop, damel du Cayor. Au dix-neuvième siècle, j'ai défendu mon royaume."],
			["Lat Dior", "Quand le chemin de fer a voulu traverser nos terres sans notre accord, je m'y suis opposé jusqu'au bout."],
			["Lat Dior", "Je suis tombé à Dékheulé, ici, au cœur du Cayor, en 1886. Malaw est resté dans toutes les mémoires."],
			["Lat Dior", "Aujourd'hui, des écoles, des rues et un stade portent mon nom. Choisir son chemin, c'est aussi ça, être libre."],
			["Alkebu", "Je comprends pourquoi la relique m'a amenée ici."],
		],
		after: [["Lat Dior", "Malaw et moi veillons sur le Cayor. Merci, Alkebu."]],
		reward: () => "Le Baol s'ouvre",
		next: "diourbel",
	},
	{
		id: "baol-wolofal",
		kingdom: "diourbel",
		year: "XXe siècle",
		title: "Les lettres du poète",
		shard: "Les lettres du poète",
		engine: "riddles",
		settings: {},
		backdrop: 10.5,
		intro: [
			["Alkebu", "Un homme de pierre, une tablette contre lui... et un grand tableau vide derrière."],
			["Le griot de la relique", "C'est un poète du Baol. Ses mots dorment dans la pierre, et ses lettres se sont effacées."],
			["Le griot de la relique", "Marche jusqu'à la tablette de la bonne réponse."],
			["Le griot de la relique", "Chaque bonne réponse lui rend une lettre."],
			...POET_INTRO.map(([, line]) => [POET_FIGURE, line]),
		],
		retry: [[POET_FIGURE, "Te revoilà, petite. Écoute bien."]],
		lost: POET_LOSE.map(([, line]) => [POET_FIGURE, line]),
		won: POET_WIN,
		after: [[POET_WIN[0][0], "Mes lettres brillent de nouveau. Va, et écris ta propre histoire."]],
		reward: (s) => (s.wrong ? `Trois lettres, ${plural(s.wrong, "erreur")}` : "Sans une seule erreur"),
		next: "thies",
	},
	{
		id: "diander-tapisserie",
		kingdom: "thies",
		year: "1966",
		title: "La tapisserie de Thiès",
		shard: "Le fil de la tapisserie",
		engine: "loom",
		settings: {},
		backdrop: 9.5,
		intro: [
			["Alkebu", "Un homme de pierre avec un livre... et un grand métier à tisser à côté de lui."],
			["Le griot de la relique", "Nous sommes à Thiès, au cœur du Diander. Cet homme, c'est Léopold Sédar Senghor, poète et premier président du Sénégal."],
			["La lissière de Thiès", "Bienvenue à la manufacture, petite. Ici, on tisse des tapisseries d'après les tableaux de nos peintres."],
			["La lissière de Thiès", "Mais regarde : la tapisserie a été découpée en neuf carrés, tout mélangés, et le dernier a disparu."],
			["La lissière de Thiès", "Suis le carton du peintre. Fais glisser les carrés dans la case vide, jusqu'à ce que chacun retrouve sa place."],
			["Alkebu", "Carré après carré. J'y vais."],
		],
		retry: [4],
		won: [
			["Léopold Sédar Senghor", "Merci, Alkebu. La tapisserie est entière, et je retrouve mes couleurs."],
			["Léopold Sédar Senghor", "Je suis Léopold Sédar Senghor, né à Joal en 1906. Poète, j'ai chanté la négritude, puis j'ai été le premier président du Sénégal, de 1960 à 1980."],
			["Léopold Sédar Senghor", "Je voulais que nos artistes aient toute leur place. C'est pour cela qu'est née ici, à Thiès, une manufacture de tapisserie."],
			["La lissière de Thiès", "C'était en 1966. Les premiers lissiers étaient de jeunes peintres de Dakar, partis apprendre le métier aux Gobelins, à Paris."],
			["La lissière de Thiès", "On tisse à la main, fil après fil, en suivant le carton d'un artiste. Une seule tapisserie peut demander des mois de travail."],
			["La lissière de Thiès", "La manufacture fête ses soixante ans, et on y apprend toujours le métier. Nos tapisseries voyagent dans le monde entier."],
			["Alkebu", "Fil après fil... Merci. J'entends la mer, maintenant."],
		],
		after: [["La lissière de Thiès", "Le métier attend la prochaine tapisserie. Reviens nous voir, petite."]],
		reward: (s) => (s.moves <= s.best ? `${s.moves} coups, sans un faux pas` : `${s.moves} coups (le moins possible : ${s.best})`),
		next: "dakar",
	},
	{
		id: "lebou-barre",
		kingdom: "dakar",
		year: "aujourd'hui",
		title: "La barre de Yoff",
		shard: "L'écume de la barre",
		engine: "pirogue",
		settings: {},
		backdrop: 7,
		intro: [
			["Alkebu", "La mer ! Et ce pêcheur de pierre qui regarde le large..."],
			["Le griot de la relique", "C'est un pêcheur lébou. Les Lébous vivent sur cette presqu'île depuis des siècles, de Yoff à Rufisque."],
			["Le griot de la relique", "Sa pirogue est restée au large. Pour la ramener, il faut passer la barre : là où les vagues se brisent avant la plage."],
			["Le griot de la relique", "Change de voie pour éviter les rochers, attrape les poissons, et saute par-dessus les vagues de la barre."],
			["Alkebu", "Je vais la ramener."],
		],
		retry: [3],
		won: [
			["Le pêcheur lébou", "Ma pirogue ! Tu as passé la barre comme une vraie fille de Yoff."],
			["Le pêcheur lébou", "Nous, les Lébous, sommes les premiers habitants de cette presqu'île. Nos villages s'appellent Yoff, Ngor, Ouakam, Hann..."],
			["Le pêcheur lébou", "À la fin du dix-huitième siècle, nos anciens se sont libérés du Cayor et ont gouverné eux-mêmes leur pays, avec Dial Diop."],
			["Le pêcheur lébou", "Chaque pirogue est peinte à la main, avec ses couleurs, son nom et ses porte-bonheur. Chacune raconte une famille."],
			["Le pêcheur lébou", "Aujourd'hui encore, la pêche nourrit le Sénégal. Prends soin de la mer, Alkebu : elle nous fait vivre."],
			["Alkebu", "Merci. Je n'oublierai pas la barre de Yoff."],
		],
		after: [["Le pêcheur lébou", "La mer est calme aujourd'hui. Merci encore, Alkebu."]],
		reward: (s) => `${plural(s.fish, "poisson")} sur ${s.total}, ${s.hits ? plural(s.hits, "choc") : "sans un choc"}`,
		next: "library",
	},
];

export const ENGINES = ["sabar", "board", "riddles", "loom", "pirogue"];

// A kingdom's episodes, in the order they are played
export const episodesOf = (kingdom) => EPISODES.filter((e) => e.kingdom === kingdom);
export const episode = (id) => EPISODES.find((e) => e.id === id) || null;

// Catches a mistyped episode at load time rather than in the middle of a game
export function checkEpisodes(kingdoms) {
	const problems = [];
	const ids = new Set();
	for (const e of EPISODES) {
		const where = `épisode « ${e.id} »`;
		if (ids.has(e.id)) problems.push(`${where} : ce nom est déjà pris`);
		ids.add(e.id);
		if (!kingdoms.includes(e.kingdom)) problems.push(`${where} : royaume inconnu « ${e.kingdom} »`);
		if (!ENGINES.includes(e.engine)) problems.push(`${where} : défi inconnu « ${e.engine} »`);
		if (e.next && e.next !== "library" && !kingdoms.includes(e.next)) problems.push(`${where} : « next » inconnu « ${e.next} »`);
		for (const key of ["intro", "won"]) if (!Array.isArray(e[key]) || !e[key].length) problems.push(`${where} : « ${key} » est vide`);
		if (!e.shard) problems.push(`${where} : son éclat (« shard ») n'a pas de nom`);
		for (const key of ["intro", "retry", "lost", "won", "after"]) {
			for (const line of e[key] || []) {
				if (typeof line === "number" ? !e.intro?.[line] : !(Array.isArray(line) && line.length === 2)) problems.push(`${where} : une ligne de « ${key} » est mal écrite`);
			}
		}
	}
	return problems;
}
