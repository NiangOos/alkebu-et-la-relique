// "Les énigmes du poète": the Baol challenge (Diourbel).
// The statue of the wolofal poet asks five riddles, each with three answers.
// Three right answers wake the Baol; three wrong ones and the statue falls back asleep.
// This file holds only the words and the rules, so the 3D scene can be built around it.
// The facts below still need a historian's check, like the rest of the game.

export const POET = "Serigne Moussa Ka";

export const RIDDLES = [
	{
		question: "Mes lettres viennent de l'arabe, mais elles parlent wolof. Pour me lire, dans quel sens tes yeux doivent-ils marcher ?",
		choices: ["De gauche à droite", "De droite à gauche", "De haut en bas"],
		answer: 1,
		explain: "Le wolofal, c'est le wolof écrit avec l'alphabet arabe, avec quelques lettres en plus pour les sons du wolof. Comme l'arabe, il se lit de droite à gauche.",
	},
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
		explain: "Cheikh Ahmadou Bamba a fondé Touba en 1887. Le Grand Magal rappelle le jour de 1895 où il est parti en exil au Gabon.",
	},
	{
		question: "Mon sol est sableux et la pluie y est rare. Pourtant, au temps des colonies, une graine de ma terre a rempli les bateaux vers la France. Laquelle ?",
		choices: ["Le riz", "L'arachide", "Le coton"],
		answer: 1,
		explain: "Le Baol est au cœur du bassin arachidier. L'arachide y était la grande culture d'exportation : on en tirait de l'huile en France.",
	},
	{
		question: "J'ai écrit mes chants en wolofal pour que tout le monde les comprenne, et pas seulement ceux qui lisent l'arabe. Qui suis-je ?",
		choices: ["Léopold Sédar Senghor", "Birago Diop", "Serigne Moussa Ka"],
		answer: 2,
		explain: "Serigne Moussa Ka, disciple de Cheikh Ahmadou Bamba, est l'un des plus grands poètes du wolofal. Senghor et Birago Diop ont surtout écrit en français.",
	},
];

export const TO_WIN = 3;
export const TO_LOSE = 3;

// What the poet says around the riddles, in the same [speaker, line] form as the other dialogs
export const INTRO = [
	[POET, "Tu viens réveiller le Baol ? Alors prouve-moi que tu sais écouter."],
	[POET, "Je vais te poser cinq énigmes. Trouve trois bonnes réponses, et mes mots te reviendront."],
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
	[POET, "Reviens quand tu veux, je te reposerai mes énigmes."],
];

// ---------- Rules ----------
// The scene keeps one state object and calls answer() each time the player picks a choice.

export function startQuiz() {
	return { index: 0, right: 0, wrong: 0, over: null };
}

// Returns the new state plus what happened: { state, correct, explain, over }
// over is "win", "lose" or null while the riddles go on.
export function answer(state, choice) {
	if (state.over) return { state, correct: false, explain: "", over: state.over };
	const riddle = RIDDLES[state.index];
	const correct = choice === riddle.answer;
	const right = state.right + (correct ? 1 : 0);
	const wrong = state.wrong + (correct ? 0 : 1);
	const over = right >= TO_WIN ? "win" : wrong >= TO_LOSE ? "lose" : null;
	const next = { index: state.index + 1, right, wrong, over };
	return { state: next, correct, explain: riddle.explain, over };
}

// The three choices in a random order, so the right one is not always in the same place.
// Each entry keeps its original index, to pass to answer().
export function shuffledChoices(riddle, random = Math.random) {
	const list = riddle.choices.map((text, index) => ({ text, index }));
	for (let i = list.length - 1; i > 0; i--) {
		const j = Math.floor(random() * (i + 1));
		[list[i], list[j]] = [list[j], list[i]];
	}
	return list;
}
