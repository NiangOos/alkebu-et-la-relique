// Rules of "Le chemin de Malaw", with no 3D in here so a solver can check every level.
// Turn order: Malaw moves (or waits), then the soldiers walk, then the train rolls on.
// A soldier only looks at the square in front of him. Coming at him from the side or from behind scatters him.

export const DIRS = { R: [1, 0], L: [-1, 0], D: [0, 1], U: [0, -1] };

// "." sand, "#" dune or rock, "=" rail, "S" start, "G" Lat Dior.
// Soldiers: x, y, facing. Train: the rail squares in order, plus hidden squares off the board.
export const LEVELS = [
	{
		name: "Les dunes",
		hint: "Les soldats regardent droit devant eux. Passe sur leurs côtés ou derrière eux.",
		map: [
			"S...#..",
			".##....",
			"....#.G",
			"#......",
			"..#..#.",
		],
		soldiers: [
			{ x: 3, y: 3, d: "R" },
			{ x: 5, y: 0, d: "D" },
		],
	},
	{
		name: "Le rail",
		hint: "Le train avance d'une case à chaque tour. Fais un détour pour traverser au bon moment.",
		// On /dev, where Malaw may wait a turn
		devHint: "Le train avance d'une case à chaque tour. Espace pour attendre le bon moment.",
		map: [
			"S..#=...",
			".#..=.#.",
			"...#=...",
			".#..=#.G",
			"....=...",
			"#.#.=.#.",
		],
		soldiers: [
			{ x: 2, y: 4, d: "U" },
			{ x: 6, y: 4, d: "L" },
			{ x: 7, y: 0, d: "D" },
		],
		train: { x: 4, hidden: 3, length: 2, start: 2 },
	},
];

export function parseLevel(def) {
	const h = def.map.length;
	const w = def.map[0].length;
	let start;
	let goal;
	def.map.forEach((row, y) => [...row].forEach((c, x) => {
		if (c === "S") start = { x, y };
		if (c === "G") goal = { x, y };
	}));
	// The train runs down its column, then spends a few turns off the board before it comes back
	let rail = null;
	if (def.train) {
		rail = [];
		for (let y = 0; y < h; y++) rail.push({ x: def.train.x, y });
		for (let i = 0; i < def.train.hidden; i++) rail.push(null);
	}
	return { ...def, w, h, start, goal, rail };
}

export function initial(level) {
	return {
		px: level.start.x,
		py: level.start.y,
		soldiers: level.soldiers.map((s) => ({ x: s.x, y: s.y, dx: DIRS[s.d][0], dy: DIRS[s.d][1], alive: true })),
		train: level.train ? level.train.start : 0,
		turn: 0,
	};
}

const cell = (level, x, y) => (x < 0 || y < 0 || x >= level.w || y >= level.h ? "#" : level.map[y][x]);

// The squares the train covers: the engine first, then the wagons behind it
export function trainCells(level, train) {
	if (!level.rail) return [];
	const n = level.rail.length;
	const out = [];
	for (let i = 0; i < level.train.length; i++) {
		const c = level.rail[(((train - i) % n) + n) % n];
		if (c) out.push(c);
	}
	return out;
}

export function nextTrainCell(level, train) {
	if (!level.rail) return null;
	return level.rail[(train + 1) % level.rail.length];
}

// move: [dx, dy], or [0, 0] to wait. Returns { state, result, events }.
// result: "blocked" (no turn spent), "ok", "win", "caught", "train".
export function step(level, s, move) {
	const [mx, my] = move;
	const next = {
		px: s.px,
		py: s.py,
		soldiers: s.soldiers.map((o) => ({ ...o })),
		train: s.train,
		turn: s.turn + 1,
	};
	const events = [];
	const tx = s.px + mx;
	const ty = s.py + my;
	if (mx || my) {
		if (cell(level, tx, ty) === "#") return { state: s, result: "blocked", events };
		if (trainCells(level, s.train).some((c) => c.x === tx && c.y === ty)) return { state: s, result: "blocked", events };
		const hit = next.soldiers.find((o) => o.alive && o.x === tx && o.y === ty);
		if (hit) {
			// Walking into his face gets Malaw seen, anything else scatters him
			if (hit.x + hit.dx === s.px && hit.y + hit.dy === s.py) return { state: next, result: "caught", events: [{ type: "seen", soldier: next.soldiers.indexOf(hit) }] };
			hit.alive = false;
			events.push({ type: "scatter", soldier: next.soldiers.indexOf(hit) });
		}
		next.px = tx;
		next.py = ty;
	}
	if (next.px === level.goal.x && next.py === level.goal.y) return { state: next, result: "win", events };

	next.soldiers.forEach((o, i) => {
		if (!o.alive) return;
		const nx = o.x + o.dx;
		const ny = o.y + o.dy;
		const c = cell(level, nx, ny);
		const busy = next.soldiers.some((p) => p !== o && p.alive && p.x === nx && p.y === ny);
		if (c === "#" || c === "=" || c === "G" || busy) {
			o.dx = -o.dx;
			o.dy = -o.dy;
			events.push({ type: "turn", soldier: i });
		} else {
			o.x = nx;
			o.y = ny;
			events.push({ type: "walk", soldier: i });
		}
	});
	if (next.soldiers.some((o) => o.alive && o.x === next.px && o.y === next.py)) return { state: next, result: "caught", events };

	if (level.rail) {
		next.train = (s.train + 1) % level.rail.length;
		if (trainCells(level, next.train).some((c) => c.x === next.px && c.y === next.py)) return { state: next, result: "train", events };
	}

	const seer = next.soldiers.findIndex((o) => o.alive && o.x + o.dx === next.px && o.y + o.dy === next.py);
	if (seer >= 0) return { state: next, result: "caught", events: [...events, { type: "seen", soldier: seer }] };
	return { state: next, result: "ok", events };
}

// The squares a soldier is watching, for the red marks on the board
export function watched(level, s) {
	return s.soldiers.filter((o) => o.alive).map((o) => ({ x: o.x + o.dx, y: o.y + o.dy })).filter((c) => cell(level, c.x, c.y) !== "#");
}
