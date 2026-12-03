// "La tapisserie de Thiès": the Diander challenge, a sliding puzzle (taquin) of 3 by 3.
// A loom stands next to Senghor's statue. Its tapestry was cut into nine squares and the last one went missing:
// slide the eight others through the empty square until the picture matches the painter's cartoon shown in the panel.
// A square in its place shows a gold thread, the statue takes its colours back as the picture comes together,
// and once it is whole the ninth square is woven back in.
import * as THREE from "three";
import { toon, noOutline, setPaint } from "./toon.js";
import { getEngine, sting, kora } from "./audio.js";

const N = 3;
const CELLS = N * N;
// The empty square of the solved picture: bottom right
const HOLE = CELLS - 1;
const W = 3.4;
const H = 3.4;
const S = W / N;
const GAP = 0.05;
// Where things stand, across (a, to the right as seen from Alkebu) and out from the statue (b)
const LOOM_A = 3.8;
const LOOM_B = 3.0;
const BOTTOM = 0.9;
const STAND = [1.7, 5.4];
const NOTES = [392, 440, 523.25, 587.33, 659.25, 783.99, 880, 987.77];
const SLIDE_TIME = 0.16;
// How far from solved the puzzle starts, in fewest moves: long enough to think, short enough for a child
const SHUFFLE = [14, 18];
// A minute and a half to finish; the last 30 seconds, the music hurries up
const TIME = 90;
const HURRY = 30;
const smooth = (t) => t * t * (3 - 2 * t);

const rowOf = (i) => Math.floor(i / N);
const colOf = (i) => i % N;
function neighbours(i) {
	const r = rowOf(i);
	const c = colOf(i);
	const out = [];
	if (r > 0) out.push(i - N);
	if (r < N - 1) out.push(i + N);
	if (c > 0) out.push(i - 1);
	if (c < N - 1) out.push(i + 1);
	return out;
}

// The shortest way from a board to solved (IDA*, guided by how far each square is from home):
// the cells whose square slides into the empty one, in order
function solve(board) {
	const b = board.slice();
	const manhattan = () => b.reduce((s, k, i) => (k === HOLE ? s : s + Math.abs(rowOf(k) - rowOf(i)) + Math.abs(colOf(k) - colOf(i))), 0);
	let bound = manhattan();
	const path = [];
	const search = (g, h, prev) => {
		const est = manhattan();
		if (est === 0) return g;
		if (g + est > bound) return -(g + est);
		let next = Infinity;
		for (const n of neighbours(h)) {
			if (n === prev) continue;
			[b[h], b[n]] = [b[n], b[h]];
			path.push(n);
			const r = search(g + 1, n, h);
			if (r >= 0) return r;
			path.pop();
			[b[h], b[n]] = [b[n], b[h]];
			next = Math.min(next, -r);
		}
		return -next;
	};
	for (;;) {
		const r = search(0, b.indexOf(HOLE), -1);
		if (r >= 0) return path;
		bound = -r;
	}
}

// The same way as arrows: the direction each square slides, which is also the key that moves it
function arrows(board) {
	let h = board.indexOf(HOLE);
	return solve(board).map((n) => {
		const dr = rowOf(h) - rowOf(n);
		const dc = colOf(h) - colOf(n);
		h = n;
		return dr < 0 ? "↑" : dr > 0 ? "↓" : dc < 0 ? "←" : "→";
	});
}

// A random board, reached by sliding from solved so it can always be solved, whose fewest moves fall in SHUFFLE
function shuffled() {
	for (;;) {
		const board = [...Array(CELLS).keys()];
		let h = HOLE;
		let prev = -1;
		const steps = 30 + Math.floor(Math.random() * 30);
		for (let i = 0; i < steps; i++) {
			const options = neighbours(h).filter((n) => n !== prev);
			const n = options[Math.floor(Math.random() * options.length)];
			[board[h], board[n]] = [board[n], board[h]];
			prev = h;
			h = n;
		}
		const best = solve(board).length;
		if (best >= SHUFFLE[0] && best <= SHUFFLE[1]) return { board, best };
	}
}

// showSolution: on /dev, the panel spells out the fastest way from the board as it stands
// onTempo(rate): how fast the challenge's music plays, 1 being its own pace
export function createTapestryChallenge({ alkebu, camera, pointer, onWin, onQuit, onTempo = () => {}, showSolution = false }) {
	const panel = document.getElementById("tapestry");
	const $ = (sel) => panel.querySelector(sel);

	let mode = "off";
	let region = null;
	let player = null;
	let engine = null;
	let clock = 0;
	let finale = 0;
	let moves = 0;
	let best = 0;
	let most = 0;
	let msgTime = 0;
	let kept = false;
	// The clock of the episode being played (js/episodes.js), the game's own by default
	let time = TIME;
	let left = time;
	let shown = -1;
	let retry = 0;
	// board[cell] = the square sitting there; HOLE marks the empty cell
	let board = [...Array(CELLS).keys()];
	const f = new THREE.Vector3(0, 0, 1);
	const right = new THREE.Vector3(1, 0, 0);
	const origin = new THREE.Vector3();
	const at = (a, b, y = 0) => origin.clone().addScaledVector(right, a).addScaledVector(f, b).setY(y);

	// ---------- The loom ----------

	const tex = new THREE.TextureLoader().load("assets/tapestry-thies.webp");
	tex.colorSpace = THREE.SRGBColorSpace;
	tex.anisotropy = 4;
	const cloth = new THREE.MeshBasicMaterial({ map: tex });

	const loom = new THREE.Group();
	const wood = toon("#7a4a26");
	const woodDark = toon("#4a2d19");
	const postH = BOTTOM + H + 0.7;
	for (const s of [-1, 1]) {
		const post = new THREE.Mesh(new THREE.BoxGeometry(0.22, postH, 0.22), wood);
		post.position.set(s * (W / 2 + 0.25), postH / 2, 0);
		post.castShadow = true;
		const foot = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.2, 1.3), woodDark);
		foot.position.set(s * (W / 2 + 0.25), 0.1, 0);
		loom.add(post, foot);
	}
	// The two rollers: the warp comes down from the top one, the woven cloth winds on the bottom one
	for (const y of [BOTTOM + H + 0.45, BOTTOM - 0.18]) {
		const roller = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, W + 0.4, 14), wood);
		roller.rotation.z = Math.PI / 2;
		roller.position.set(0, y, 0);
		roller.castShadow = true;
		loom.add(roller);
	}
	const warpMat = toon("#f1e6cc");
	for (let i = 0; i <= 16; i++) {
		const t = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.4, 4), warpMat);
		t.position.set(-W / 2 + (i / 16) * W, BOTTOM + H + 0.22, 0.02);
		loom.add(t);
	}
	// Behind the squares, the bare warp: what shows through the empty one
	const warpBack = (() => {
		const c = document.createElement("canvas");
		c.width = c.height = 128;
		const g = c.getContext("2d");
		g.fillStyle = "#5a3a22";
		g.fillRect(0, 0, 128, 128);
		g.strokeStyle = "#e9dcbc";
		g.lineWidth = 2;
		for (let x = 4; x < 128; x += 8) {
			g.beginPath();
			g.moveTo(x, 0);
			g.lineTo(x, 128);
			g.stroke();
		}
		const t = new THREE.CanvasTexture(c);
		t.colorSpace = THREE.SRGBColorSpace;
		t.wrapS = t.wrapT = THREE.RepeatWrapping;
		t.repeat.set(3, 3);
		return t;
	})();
	const back = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ map: warpBack }));
	back.position.set(0, BOTTOM + H / 2, -0.01);
	loom.add(back);

	const cellX = (i) => -W / 2 + (colOf(i) + 0.5) * S;
	const cellY = (i) => BOTTOM + H - (rowOf(i) + 0.5) * S;

	// The squares, each showing its own part of the picture; the ninth one only comes back at the end
	const glowMat = noOutline(new THREE.MeshBasicMaterial({ color: "#ffd23a", transparent: true, opacity: 0, depthWrite: false }));
	const tiles = Array.from({ length: CELLS }, (_, k) => {
		const geo = new THREE.PlaneGeometry(S, S);
		const uv = geo.attributes.uv;
		for (let i = 0; i < uv.count; i++) {
			uv.setX(i, (colOf(k) + uv.getX(i)) / N);
			uv.setY(i, 1 - (rowOf(k) + 1 - uv.getY(i)) / N);
		}
		const mat = k === HOLE ? cloth.clone() : cloth;
		if (k === HOLE) mat.transparent = true;
		const mesh = new THREE.Mesh(geo, mat);
		mesh.userData.tile = k;
		const glow = new THREE.Mesh(new THREE.PlaneGeometry(S + 0.1, S + 0.1), glowMat.clone());
		glow.position.z = -0.02;
		const g = new THREE.Group();
		g.add(glow, mesh);
		loom.add(g);
		return { k, cell: k, g, mesh, glow, x: 0, y: 0, fromX: 0, fromY: 0, t: 1 };
	});
	const movable = () => tiles.filter((t) => t.k !== HOLE);

	// ---------- Statue colours ----------

	let stages = [];
	let painted = [];
	function paintStage(i) {
		if (!painted[i]) painted[i] = 0.001;
	}

	// ---------- Panel ----------

	function say(text, kind = "") {
		const msg = $(".msg");
		msg.textContent = text;
		msg.className = "msg" + (text ? " on" : "") + (kind ? ` ${kind}` : "");
		msgTime = clock;
	}
	const placed = () => movable().filter((t) => t.cell === t.k).length;
	const solution = showSolution ? Object.assign(document.createElement("p"), { className: "solution" }) : null;
	if (solution) $(".stats").after(solution);
	const clockText = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
	function drawTime() {
		const s = Math.max(0, Math.ceil(left));
		if (s === shown) return;
		shown = s;
		const el = $(".time");
		el.querySelector("b").textContent = clockText(s);
		el.classList.toggle("hurry", s <= HURRY);
	}
	function drawStats() {
		$(".placed b").textContent = `${placed()} / ${CELLS - 1}`;
		$(".moves b").textContent = String(moves);
		if (solution) {
			const list = mode === "play" || mode === "off" ? arrows(board) : [];
			solution.innerHTML = list.length ? `<small>Dev · solution en ${list.length} coups</small>${list.join(" ")}` : "";
		}
	}

	// ---------- Flow ----------

	function setBoard(b) {
		board = b.slice();
		board.forEach((k, cell) => {
			const t = tiles[k];
			t.cell = cell;
			t.x = t.fromX = cellX(cell);
			t.y = t.fromY = cellY(cell);
			t.t = 1;
		});
	}

	function start(r, p, toward, settings = {}) {
		region = r;
		player = p;
		time = settings.time || TIME;
		engine = getEngine();
		f.copy(toward).setY(0).normalize();
		right.set(f.z, 0, -f.x);
		origin.copy(region.spot);
		region.statue.rotation.y = Math.atan2(f.x, f.z);

		if (kept) loom.removeFromParent();
		kept = false;
		loom.position.copy(at(LOOM_A, LOOM_B));
		loom.rotation.y = Math.atan2(f.x, f.z);
		region.group.add(loom);

		stages = region.statue.userData.stages;
		deal();

		player.pos.copy(at(...STAND));
		const loomAt = at(LOOM_A, LOOM_B);
		player.facing = Math.atan2(loomAt.x - player.pos.x, loomAt.z - player.pos.z);
		player.move = 0;
		alkebu.group.position.copy(player.pos);
		alkebu.group.rotation.y = player.facing;

		clock = 0;
		say("");
		panel.classList.add("on");
		mode = "play";
	}

	// A fresh board and a full clock: at the start, and again when the time runs out
	function deal() {
		const s = shuffled();
		best = s.best;
		setBoard(s.board);
		for (const t of tiles) {
			t.mesh.scale.setScalar((S - GAP) / S);
			t.glow.material.opacity = 0;
		}
		const ninth = tiles[HOLE];
		ninth.g.visible = false;
		ninth.mesh.material.opacity = 0;
		painted = stages.map(() => 0);
		stages.forEach((list) => list.forEach((m) => setPaint(m, 0)));
		moves = 0;
		most = placed();
		finale = 0;
		left = time;
		shown = -1;
		onTempo(1);
		drawTime();
		drawStats();
	}

	// Out of time: the lissière mixes the squares again and the clock starts over
	function timeout() {
		mode = "timeout";
		retry = 2.8;
		onTempo(1);
		sting(engine, false);
		say("Le temps est écoulé ! La lissière remélange la tapisserie.", "bad");
	}

	// won: the loom stays next to the statue, the camera and Alkebu go around it
	function stop(won = false) {
		mode = "off";
		onTempo(1);
		panel.classList.remove("on");
		if (!won) return loom.removeFromParent();
		kept = true;
		loom.updateMatrixWorld(true);
		loom.traverse((m) => m.isMesh && region.blockers.push(m));
		for (let a = -W / 2 - 0.3; a <= W / 2 + 0.3; a += 0.5) {
			const p = at(LOOM_A + a, LOOM_B);
			region.colliders.push({ x: p.x, z: p.z, r: 0.45 });
		}
	}

	function quit() {
		stop();
		stages.forEach((list) => list.forEach((m) => setPaint(m, 0)));
		onQuit();
	}

	const sliding = () => tiles.some((t) => t.t < 1);
	const holeCell = () => board.indexOf(HOLE);

	// Slides the square in `cell` into the empty one, if they touch
	function slide(cell) {
		if (mode !== "play" || cell < 0 || cell >= CELLS || sliding()) return false;
		const h = holeCell();
		if (!neighbours(h).includes(cell)) return false;
		const t = tiles[board[cell]];
		[board[cell], board[h]] = [board[h], board[cell]];
		t.cell = h;
		t.fromX = t.x;
		t.fromY = t.y;
		t.t = 0;
		tiles[HOLE].cell = cell;
		moves++;

		const before = most;
		const now = placed();
		most = Math.max(most, now);
		if (t.cell === t.k) {
			kora(engine, NOTES[(now - 1) % NOTES.length] * 2, engine.ctx.currentTime + 0.05, 0.7);
			if (now > before && now < CELLS - 1) say(now >= 6 ? "Presque ! Encore un effort." : "Un carré à sa place.", "good");
		} else kora(engine, NOTES[colOf(h) + rowOf(h)], engine.ctx.currentTime, 0.35);
		if (moves > best + 24 && clock - msgTime > 8) say("Astuce : range d'abord la rangée du haut, puis le reste en tournant autour de la case vide.");
		if (most >= 3) paintStage(0);
		if (most >= 6) paintStage(1);
		drawStats();
		if (now === CELLS - 1) finish();
		return true;
	}

	// Arrow keys push a square toward the empty cell: ← moves the square on its right, and so on
	function push(dr, dc) {
		const h = holeCell();
		const r = rowOf(h) - dr;
		const c = colOf(h) - dc;
		if (r < 0 || r >= N || c < 0 || c >= N) return;
		slide(r * N + c);
	}

	function finish() {
		mode = "finale";
		finale = 0;
		onTempo(1);
		sting(engine, true);
		say("La tapisserie est entière !", "good");
		const ninth = tiles[HOLE];
		ninth.cell = HOLE;
		ninth.x = cellX(HOLE);
		ninth.y = cellY(HOLE);
		ninth.g.visible = true;
		paintStage(0);
		paintStage(1);
		paintStage(2);
	}

	// ---------- Frame ----------

	const ray = new THREE.Raycaster();
	const ndc = new THREE.Vector2();
	function tileUnder(x, y) {
		ndc.set((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1);
		ray.setFromCamera(ndc, camera);
		const hit = ray.intersectObjects(movable().map((t) => t.mesh), false)[0];
		return hit ? tiles[hit.object.userData.tile] : null;
	}
	const canSlide = (t) => t && neighbours(holeCell()).includes(t.cell);

	const KEYS = [
		[["ArrowUp", "KeyW"], -1, 0],
		[["ArrowDown", "KeyS"], 1, 0],
		[["ArrowLeft", "KeyA"], 0, -1],
		[["ArrowRight", "KeyD"], 0, 1],
	];

	function update(dt, inp) {
		if (mode === "off") return;
		clock += dt;
		if ((mode === "play" || mode === "timeout") && inp.pressed.has("Escape")) return quit();

		// The clock: the last seconds tick, and the music speeds up to half again its pace by the end
		if (mode === "play") {
			const before = Math.ceil(left);
			left -= dt;
			if (left <= HURRY) onTempo(1 + 0.5 * (1 - Math.max(0, left) / HURRY));
			if (left <= 10 && Math.ceil(left) !== before && left > 0) kora(engine, 1318.5, engine.ctx.currentTime, 0.18);
			drawTime();
			if (left <= 0) timeout();
		} else if (mode === "timeout") {
			retry -= dt;
			if (retry <= 0) {
				deal();
				say("Nouvelle tapisserie : tu as de nouveau 1 min 30.", "good");
				mode = "play";
			}
		}

		if (mode === "play") {
			for (const [codes, dr, dc] of KEYS) if (codes.some((c) => inp.pressed.has(c))) push(dr, dc);
			if (inp.click) {
				const t = tileUnder(inp.click.x, inp.click.y);
				if (t && !slide(t.cell) && !sliding()) kora(engine, 196, engine.ctx.currentTime, 0.25);
			}
			if (clock - msgTime > 3 && $(".msg").textContent) say("");
		}

		// Hover with the mouse on a square that can slide; a gold thread on the squares in their place
		const hover = mode === "play" && pointer.inside ? tileUnder(pointer.x, pointer.y) : null;
		for (const t of tiles) {
			if (t.t < 1) {
				t.t = Math.min(1, t.t + dt / SLIDE_TIME);
				const k = smooth(t.t);
				t.x = t.fromX + (cellX(t.cell) - t.fromX) * k;
				t.y = t.fromY + (cellY(t.cell) - t.fromY) * k;
			}
			const lit = mode !== "play" ? 0 : hover === t && canSlide(t) ? 0.7 : t.k !== HOLE && t.cell === t.k ? 0.3 : 0;
			t.glow.material.opacity += (lit - t.glow.material.opacity) * Math.min(1, dt * 14);
			t.g.position.set(t.x, t.y, 0.06 + (hover === t && canSlide(t) ? 0.05 : 0));
		}

		painted.forEach((v, i) => {
			if (v > 0 && v < 1) {
				painted[i] = Math.min(1, v + dt / 1.4);
				for (const m of stages[i]) setPaint(m, painted[i]);
			}
		});

		if (mode === "finale") {
			finale += dt;
			// The ninth square is woven back in, then the gaps close and the squares become one cloth
			const ninth = tiles[HOLE];
			const w = smooth(Math.min(1, finale / 0.7));
			ninth.mesh.material.opacity = w;
			ninth.g.position.z = 0.06 + (1 - w) * 0.6;
			const k = smooth(THREE.MathUtils.clamp((finale - 0.7) / 0.8, 0, 1));
			for (const t of tiles) t.mesh.scale.setScalar((S - GAP * (1 - k)) / S);
			if (finale > 3.4) {
				stop(true);
				onWin({ moves, best });
			}
		}
	}

	// From in front, a little to the side: the statue on the left, the loom on the right.
	// An upright phone keeps only the loom in view.
	function cameraTarget(pos, look) {
		const upright = camera.aspect < 1;
		const across = upright ? LOOM_A : LOOM_A * 0.5;
		const half = upright ? W / 2 + 0.6 : W / 2 + LOOM_A * 0.5 + 1.2;
		look.copy(at(across, LOOM_B, BOTTOM + H * 0.48));
		const halfWide = Math.atan(Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect);
		const dist = Math.max(8.5, half / Math.tan(halfWide) + 1.5);
		pos.copy(at(across - 0.6, LOOM_B + dist, BOTTOM + H * 0.48 + 0.9 + dist * 0.12));
	}

	// Dev shortcut: every square slides to its place, the finale and the story still play
	function skip() {
		if (mode !== "play") return;
		for (const t of movable()) {
			t.fromX = t.x;
			t.fromY = t.y;
			t.cell = t.k;
			t.t = 0;
		}
		board = [...Array(CELLS).keys()];
		drawStats();
		finish();
	}

	return {
		start,
		update,
		cameraTarget,
		skip,
		peek: () => ({ mode, moves, best, placed: placed(), board: board.slice(), hole: holeCell(), left: +left.toFixed(1) }),
		// Debug: set the time left on the clock
		setLeft: (s) => {
			left = s;
		},
		// The fastest way from the board as it stands, as the arrows to press
		solution: () => arrows(board),
		// Debug: slide the square in a cell, or with the arrows' directions
		slide: (cell) => slide(cell),
		push: (dr, dc) => push(dr, dc),
		get active() {
			return mode !== "off";
		},
	};
}
