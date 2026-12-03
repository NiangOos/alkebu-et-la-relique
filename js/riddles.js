// "La mémoire du poète": the Baol challenge (Diourbel). His words have faded with his letters:
// each thing he cannot remember about the Baol, Alkebu helps him find, and a letter comes back.
// The statue of the wolofal poet asks five riddles, drawn from a pool of ten, each with three answers.
// Three right answers wake the Baol; three wrong ones and the statue falls back asleep.
// A new try draws riddles the player did not see on the last one.
// This file holds only the words and the rules, so the 3D scene can be built around it.
// The facts below still need a historian's check, like the rest of the game.

export const POET = "Serigne Moussa Ka";

export const RIDDLES = [
	{
		question: "Au Waalo, le roi était le brak. Au Cayor, le damel. Ici, au Baol, comment l'appelait-on ?",
		choices: ["Le teeñ", "Le bour", "Le mansa"],
		answer: 0,
		explain: "Le roi du Baol portait le titre de teeñ (on l'écrit aussi « teigne »). Le bour régnait sur le Sine et le Saloum, et le mansa sur l'empire du Mali.",
	},
	{
		question: "À la fin du dix-neuvième siècle, un homme de foi a fondé une ville au cœur du Baol. Chaque année, des millions de pèlerins y viennent pour le Magal. Quelle est cette ville ?",
		choices: ["Tivaouane", "Kaolack", "Touba"],
		answer: 2,
		explain: "Cheikh Ahmadou Bamba a fondé Touba en 1887. C'est aujourd'hui l'une des plus grandes villes du Sénégal.",
	},
	{
		question: "Mon sol est sableux et la pluie y est rare. Pourtant, au temps des colonies, une graine de ma terre a rempli les bateaux vers la France. Laquelle ?",
		choices: ["Le riz", "L'arachide", "Le coton"],
		answer: 1,
		explain: "Le Baol est au cœur du bassin arachidier. L'arachide y était la grande culture d'exportation : on en tirait de l'huile en France.",
	},
	{
		question: "Le teeñ ne vivait pas à Diourbel. Dans quelle ville se trouvait la capitale du royaume du Baol ?",
		choices: ["Podor", "Lambaye", "Joal"],
		answer: 1,
		explain: "Lambaye était la capitale du Baol. Podor est au bord du fleuve, dans le Fouta, et Joal sur la côte du Sine.",
	},
	{
		question: "Jusqu'au milieu du seizième siècle, le teeñ n'était pas libre : il devait obéir au bourba, un roi plus puissant que lui. De quel empire le bourba était-il le chef ?",
		choices: ["L'empire du Djolof", "L'empire du Ghana", "L'empire songhaï"],
		answer: 0,
		explain: "Le bourba régnait sur l'empire du Djolof. Le Baol, le Cayor et le Waalo en dépendaient, puis ils ont pris leur indépendance vers le milieu du seizième siècle.",
	},
	{
		question: "Parfois, un même roi régnait à la fois sur le Cayor et sur le Baol. Quel titre portait-il ?",
		choices: ["Brak-damel", "Damel-teeñ", "Bour-teeñ"],
		answer: 1,
		explain: "Le roi des deux royaumes était appelé damel-teeñ : damel du Cayor et teeñ du Baol en même temps.",
	},
	{
		question: "Pendant des années, les colons ont obligé Cheikh Ahmadou Bamba à vivre sous surveillance dans une ville du Baol. C'est aujourd'hui la capitale de la région. Laquelle ?",
		choices: ["Thiès", "Louga", "Diourbel"],
		answer: 2,
		explain: "Cheikh Ahmadou Bamba a vécu en résidence surveillée à Diourbel de 1912 à 1927. Diourbel est aujourd'hui la capitale de la région.",
	},
	{
		question: "Au Baol, les Wolofs ont toujours vécu aux côtés d'un autre grand peuple, dont la langue est aussi celle du Sine. Lequel ?",
		choices: ["Les Sérères", "Les Diolas", "Les Bassaris"],
		answer: 0,
		explain: "Les Sérères vivent au Baol depuis des siècles, à côté des Wolofs. On parle aussi leur langue dans le Sine. Les Diolas vivent surtout en Casamance, et les Bassaris près de Kédougou.",
	},
	{
		question: "Au début du vingtième siècle, comment les arachides du Baol partaient-elles jusqu'au port de Dakar ?",
		choices: ["En pirogue", "En car rapide", "En train"],
		answer: 2,
		explain: "Le chemin de fer est arrivé jusqu'à Diourbel et au-delà. Les trains emportaient les sacs d'arachides vers le port de Dakar.",
	},
	{
		question: "Je suis un arbre géant. Mon tronc garde l'eau pour la saison sèche, et mon fruit s'appelle le pain de singe. Qui suis-je ?",
		choices: ["Le rônier", "Le baobab", "Le fromager"],
		answer: 1,
		explain: "C'est le baobab, l'arbre emblème du Sénégal. Son fruit, le bouye, sert à faire une boisson très appréciée.",
	},
];

export const PER_GAME = 5;
export const TO_WIN = 3;
export const TO_LOSE = 3;

// What the poet says around the riddles, in the same [speaker, line] form as the other dialogs
export const INTRO = [
	[POET, "Tu viens réveiller le Baol ? Alors prouve-moi que tu sais écouter."],
	[POET, "Trouve trois bonnes réponses, et mes mots te reviendront."],
	[POET, "Mais si tu te trompes trois fois, je retournerai dormir dans la pierre."],
];

export const WIN = [
	[POET, "Tu as bien écouté, petite. Mes lettres se rallument une à une."],
	[POET, "Je suis Serigne Moussa Ka. J'ai écrit en wolofal, le wolof en lettres arabes, pour que chacun puisse lire et chanter dans sa propre langue."],
	[POET, "Une langue qu'on écrit ne s'oublie pas. Garde la tienne vivante."],
	["Alkebu", "Je la garderai. Merci, Serigne Moussa Ka."],
];

export const LOSE = [
	[POET, "Trois erreurs... mes lettres s'éteignent."],
	[POET, "Reviens quand tu veux."],
];

// ---------- Rules ----------
// The scene keeps one state object: startQuiz() for each try, current() for the riddle to show,
// answer() each time the player picks a choice.

function shuffle(list, random) {
	for (let i = list.length - 1; i > 0; i--) {
		const j = Math.floor(random() * (i + 1));
		[list[i], list[j]] = [list[j], list[i]];
	}
	return list;
}

// Pass the state of the last try so the new one draws riddles the player has not just seen.
// With ten riddles and five per game, a retry always gets five new ones.
// `rules` comes from the episode (js/episodes.js): its own riddles and how many to win or lose, the game's own by default
export function startQuiz(last = null, random = Math.random, rules = {}) {
	const { riddles = RIDDLES, perGame = PER_GAME, toWin = TO_WIN, toLose = TO_LOSE } = rules;
	// The last try only counts if it was on the same riddles
	const seen = new Set(last && last.riddles === riddles ? last.order : []);
	const fresh = shuffle(riddles.map((_, i) => i).filter((i) => !seen.has(i)), random);
	const again = shuffle([...seen], random);
	const order = [...fresh, ...again].slice(0, perGame);
	return { order, index: 0, right: 0, wrong: 0, over: null, riddles, perGame, toWin, toLose };
}

export const current = (state) => (state.riddles || RIDDLES)[state.order[state.index]];

// Returns the new state plus what happened: { state, correct, explain, over }
// over is "win", "lose" or null while the riddles go on.
export function answer(state, choice) {
	if (state.over) return { state, correct: false, explain: "", over: state.over };
	const riddle = current(state);
	const correct = choice === riddle.answer;
	const right = state.right + (correct ? 1 : 0);
	const wrong = state.wrong + (correct ? 0 : 1);
	const over = right >= (state.toWin ?? TO_WIN) ? "win" : wrong >= (state.toLose ?? TO_LOSE) ? "lose" : null;
	return { state: { ...state, index: state.index + 1, right, wrong, over }, correct, explain: riddle.explain, over };
}

// The three choices in a random order, so the right one is not always in the same place.
// Each entry keeps its original index, to pass to answer().
export const shuffledChoices = (riddle, random = Math.random) =>
	shuffle(riddle.choices.map((text, index) => ({ text, index })), random);
