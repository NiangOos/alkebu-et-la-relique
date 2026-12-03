// "Le chemin de Malaw": a carved board appears around the Louga statue.
// The player guides Malaw to Lat Dior, one square per turn, past the soldiers and the train.
import * as THREE from "three";
import { LEVELS, parseLevel, initial, step, trainCells, nextTrainCell, watched } from "./board-logic.js";
import { buildHorse, buildKing, buildSoldier, buildEngine, buildWagon, mergeByMaterial, HORSE, KING, SOLDIER, TRAIN } from "./figures.js";
import { toon, noOutline, setPaint } from "./toon.js";
import { getEngine, hooves, whistle, sting } from "./audio.js";

const TILE = 2.2;
const TOP = 0.32;
const ANIM = 0.3;
const KEYS = { KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };
const easeOut = (t) => 1 - (1 - t) * (1 - t);

// One material per colour, shared by every piece
const mats = new Map();
const colored = (palette) => (part) => {
	const c = palette[part];
	if (!mats.has(c)) mats.set(c, toon(c));
	return mats.get(c);
};

// canWait: Malaw may stay put for a turn (Espace, the button, or a click on his own square).
// Only on /dev: both boards are solvable without it, and players should find the detour.
export function createStrategy({ alkebu, camera, onWin, onQuit, canWait = false }) {
	const panel = document.getElementById("strategy");
	const $ = (sel) => panel.querySelector(sel);
	panel.querySelector('[data-key="Space"]').hidden = !canWait;

	let mode = "off";
	let region = null;
	let levelIndex = 0;
	// The boards of the episode being played (js/episodes.js), the game's own by default
	let levels = LEVELS;
	let level = null;
	let state = null;
	let board = null;
	let tiles = [];
	let pieces = null;
	let anim = 0;
	let pending = null;
	let shake = 0;
	let moves = 0;
	let totalMoves = 0;
	let finale = 0;
	let engine = null;
	const center = new THREE.Vector3();
	const raycaster = new THREE.Raycaster();

	const cellPos = (x, y) => new THREE.Vector3((x - (level.w - 1) / 2) * TILE, TOP, (y - (level.h - 1) / 2) * TILE);

	// ---------- Building a board ----------

	const sandA = toon("#e6b56a");
	const sandB = toon("#d9a65c");
	const goldTile = toon("#e9b730", { emissive: new THREE.Color("#5a3a00") });
	const railTile = toon("#b98f5a");
	const wood = toon("#5b3a25");
	const dune = toon("#cf9a52");
	const rock = toon("#8f8070");
	const steel = toon("#6d6a70");
	const overlay = (color, opacity) => noOutline(new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false }));
	const redMat = overlay("#e0402f", 0.55);
	// Level crossing stripes: plain orange melted into the sand
	const orangeMat = overlay("#ffffff", 0.85);
	orangeMat.map = (() => {
		const c = document.createElement("canvas");
		c.width = c.height = 64;
		const g = c.getContext("2d");
		g.fillStyle = "#2a2320";
		g.fillRect(0, 0, 64, 64);
		g.strokeStyle = "#ffd23a";
		g.lineWidth = 11;
		for (let i = -64; i <= 128; i += 22) {
			g.beginPath();
			g.moveTo(i, 64);
			g.lineTo(i + 64, 0);
			g.stroke();
		}
		const t = new THREE.CanvasTexture(c);
		t.colorSpace = THREE.SRGBColorSpace;
		t.wrapS = t.wrapT = THREE.RepeatWrapping;
		t.repeat.set(2, 2);
		return t;
	})();
	const hintMat = overlay("#fff1b8", 0.55);

	function buildBoard() {
		if (board) board.removeFromParent();
		board = new THREE.Group();
		board.position.copy(region.spot);
		region.group.add(board);
		tiles = [];

		const frame = new THREE.Mesh(new THREE.BoxGeometry(level.w * TILE + 0.8, 0.3, level.h * TILE + 0.8), wood);
		frame.position.y = 0.12;
		frame.receiveShadow = true;
		board.add(frame);

		for (let y = 0; y < level.h; y++) {
			for (let x = 0; x < level.w; x++) {
				const c = level.map[y][x];
				const p = cellPos(x, y);
				const mat = c === "G" ? goldTile : c === "=" ? railTile : (x + y) % 2 ? sandA : sandB;
				const tile = new THREE.Mesh(new THREE.BoxGeometry(TILE - 0.08, 0.2, TILE - 0.08), mat);
				tile.position.set(p.x, TOP - 0.1, p.z);
				tile.receiveShadow = true;
				tile.userData = { x, y };
				board.add(tile);
				tiles.push(tile);
				if (c === "#") {
					// Dunes and rocks block the way
					if ((x * 7 + y * 3) % 3) {
						const d = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), dune);
						d.scale.set(0.95, 0.75 + ((x + y) % 2) * 0.3, 0.85);
						d.position.copy(p);
						d.castShadow = true;
						board.add(d);
					} else {
						const r = new THREE.Mesh(new THREE.DodecahedronGeometry(0.62), rock);
						r.position.copy(p).add(new THREE.Vector3(0, 0.35, 0));
						r.scale.y = 0.8;
						r.castShadow = true;
						board.add(r);
					}
				}
				if (c === "=") {
					for (const s of [-1, 1]) {
						const rail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, TILE), steel);
						rail.position.copy(p).add(new THREE.Vector3(0.5 * s, 0.04, 0));
						board.add(rail);
					}
					for (const z of [-0.7, 0, 0.7]) {
						const tie = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.05, 0.22), wood);
						tie.position.copy(p).add(new THREE.Vector3(0, 0.01, z));
						board.add(tie);
					}
				}
			}
		}

		const king = buildKing(colored(KING));
		king.position.copy(cellPos(level.goal.x, level.goal.y));
		king.rotation.y = -Math.PI / 2;
		board.add(king);

		const horse = buildHorse(colored(HORSE));
		horse.scale.setScalar(0.95);
		board.add(horse);

		const soldiers = level.soldiers.map(() => {
			const s = buildSoldier(colored(SOLDIER));
			board.add(s);
			return s;
		});

		let train = [];
		if (level.rail) {
			train = [buildEngine(colored(TRAIN))];
			for (let i = 1; i < level.train.length; i++) train.push(buildWagon(colored(TRAIN)));
			for (const t of train) board.add(t);
		}

		const marks = { red: [], orange: [], hint: [] };
		pieces = { horse, soldiers, train, king, marks };
		for (const o of [horse, ...soldiers, ...train, king]) {
			o.traverse((m) => m.isMesh && (m.castShadow = true));
			// Each piece moves as a whole: its parts can be one mesh per colour
			mergeByMaterial(o);
		}
	}

	// ---------- Placing pieces ----------

	// Each piece remembers where it comes from and where it goes, so a turn can be animated
	function target(obj, pos, yaw, extra = {}) {
		obj.userData.from = obj.userData.to ? obj.userData.to.clone() : pos.clone();
		obj.userData.to = pos.clone();
		obj.userData.yawFrom = obj.userData.yawTo ?? yaw;
		obj.userData.yawTo = yaw;
		Object.assign(obj.userData, extra);
	}

	function placeAll(s, instant, move = [0, 0]) {
		const P = pieces;
		const yaw = move[0] || move[1] ? Math.atan2(move[0], move[1]) : P.horse.userData.yawTo ?? Math.PI;
		target(P.horse, cellPos(s.px, s.py), yaw, { hop: !!(move[0] || move[1]) });
		s.soldiers.forEach((o, i) => {
			const obj = P.soldiers[i];
			if (!o.alive) {
				if (!obj.userData.gone) target(obj, obj.userData.to, obj.userData.yawTo, { gone: true, hop: false });
				return;
			}
			obj.visible = true;
			obj.userData.gone = false;
			obj.rotation.z = 0;
			target(obj, cellPos(o.x, o.y), Math.atan2(o.dx, o.dy), { hop: false });
		});
		if (level.rail) {
			P.train.forEach((t, i) => {
				const idx = (((s.train - i) % level.rail.length) + level.rail.length) % level.rail.length;
				const c = level.rail[idx];
				if (!c) {
					t.visible = false;
					t.userData.to = null;
					return;
				}
				const pos = cellPos(c.x, c.y);
				// Entering from the top: start just above the board
				if (!t.visible || !t.userData.to) t.userData.to = pos.clone().add(new THREE.Vector3(0, 0, -TILE));
				t.visible = true;
				target(t, pos, 0, { hop: false });
			});
		}
		if (instant) {
			for (const o of [P.horse, ...P.soldiers, ...P.train]) {
				if (!o.userData.to) continue;
				o.userData.from = o.userData.to.clone();
				o.userData.yawFrom = o.userData.yawTo;
			}
			anim = ANIM;
			apply(1);
		} else {
			anim = 0;
			apply(0);
		}
	}

	function apply(k) {
		const P = pieces;
		for (const o of [P.horse, ...P.soldiers, ...P.train]) {
			const d = o.userData;
			if (!d.to || !o.visible) continue;
			const e = easeOut(k);
			o.position.lerpVectors(d.from, d.to, e);
			if (d.hop) o.position.y += Math.sin(Math.PI * k) * 0.6;
			o.rotation.y = d.yawFrom + Math.atan2(Math.sin(d.yawTo - d.yawFrom), Math.cos(d.yawTo - d.yawFrom)) * Math.min(1, k * 2);
			if (d.gone) {
				// Scattered: the piece tips over and sinks into the sand
				o.rotation.z = k * 1.5;
				o.position.y = d.to.y - k * 0.9;
				if (k >= 1) o.visible = false;
			}
		}
	}

	function drawMarks() {
		const P = pieces;
		for (const list of Object.values(P.marks)) for (const m of list) m.removeFromParent();
		P.marks = { red: [], orange: [], hint: [] };
		// On the rail a mark sits over the sleepers and rails, which would hide it otherwise
		const mark = (x, y, mat, list, size = TILE - 0.2, lift = level.map[y][x] === "=" ? 0.1 : 0.015) => {
			const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size).rotateX(-Math.PI / 2), mat);
			m.position.copy(cellPos(x, y)).add(new THREE.Vector3(0, lift, 0));
			board.add(m);
			list.push(m);
		};
		for (const c of watched(level, state)) mark(c.x, c.y, redMat, P.marks.red);
		const n = nextTrainCell(level, state.train);
		if (n) mark(n.x, n.y, orangeMat, P.marks.orange);
		// Small light squares where Malaw can go next
		for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
			const x = state.px + dx;
			const y = state.py + dy;
			if (x < 0 || y < 0 || x >= level.w || y >= level.h || level.map[y][x] === "#") continue;
			mark(x, y, hintMat, P.marks.hint, 0.7);
		}
	}

	// ---------- Flow ----------

	function loadLevel(i) {
		levelIndex = i;
		level = parseLevel(levels[i]);
		state = initial(level);
		moves = 0;
		buildBoard();
		placeAll(state, true);
		drawMarks();
		$(".level b").textContent = `Plateau ${i + 1} sur ${levels.length}`;
		$(".level span").textContent = level.name;
		$(".tip").textContent = canWait && level.devHint ? level.devHint : level.hint;
		$(".legend .orange").parentElement.hidden = !level.rail;
		drawMoves();
		say("");
	}

	function start(r, player, settings = {}) {
		region = r;
		levels = settings.levels || LEVELS;
		engine = getEngine();
		totalMoves = 0;
		finale = 0;
		mode = "play";
		region.statue.visible = false;
		levelIndex = 0;
		level = parseLevel(levels[0]);
		center.copy(region.spot);
		// Alkebu watches from the south edge of the board
		player.pos.copy(region.spot).add(new THREE.Vector3(0, 0, (level.h / 2) * TILE + 1.8));
		player.facing = Math.PI;
		alkebu.group.position.copy(player.pos);
		alkebu.group.rotation.y = player.facing;
		loadLevel(0);
		panel.classList.add("on");
	}

	function stop() {
		mode = "off";
		panel.classList.remove("on");
		if (board) board.removeFromParent();
		board = null;
		region.statue.visible = true;
	}

	function quit() {
		stop();
		onQuit();
	}

	function say(text, kind = "") {
		const msg = $(".msg");
		msg.textContent = text;
		msg.className = "msg" + (text ? " on" : "") + (kind ? ` ${kind}` : "");
	}

	function drawMoves() {
		$(".moves b").textContent = String(moves);
	}

	function turn(move) {
		if (mode !== "play" || anim < ANIM || pending) return;
		const r = step(level, state, move);
		if (r.result === "blocked") {
			shake = 0.25;
			return;
		}
		moves++;
		totalMoves++;
		drawMoves();
		say("");
		if (move[0] || move[1]) hooves(engine);
		if (level.rail && r.state.train !== state.train) {
			const enters = trainCells(level, r.state.train).length && !trainCells(level, state.train).length;
			if (enters) whistle(engine);
		}
		state = r.state;
		placeAll(state, false, move);
		for (const m of Object.values(pieces.marks).flat()) m.visible = false;
		pending = r.result;
	}

	function resolve() {
		const result = pending;
		pending = null;
		if (result === "ok") return drawMarks();
		if (result === "caught" || result === "train") {
			sting(engine, false);
			shake = 0.6;
			say(result === "train" ? (canWait ? "Le train passe ! Attends le bon moment." : "Le train passe ! Fais un détour pour arriver au bon moment.") : "Repéré ! Malaw revient au départ.", "bad");
			mode = "wait";
			setTimeout(() => {
				if (mode !== "wait") return;
				mode = "play";
				state = initial(level);
				moves = 0;
				drawMoves();
				placeAll(state, false);
				pending = "ok";
			}, 1100);
			return;
		}
		if (result === "win") {
			sting(engine, true);
			say(levelIndex + 1 < levels.length ? "Bien joué ! Malaw passe." : "Malaw a rejoint Lat Dior !", "good");
			mode = "wait";
			setTimeout(() => {
				if (mode !== "wait") return;
				if (levelIndex + 1 < levels.length) {
					mode = "play";
					loadLevel(levelIndex + 1);
				} else {
					// The board goes, the statue comes back and takes its colours
					stop();
					mode = "finale";
					finale = 0;
				}
			}, 1500);
		}
	}

	// ---------- Frame ----------

	function update(dt, inp) {
		if (mode === "off") return;
		if (mode === "finale") {
			finale += dt;
			const t = Math.min(1, finale / 2.2);
			for (const m of region.statue.userData.stages.flat()) {
				setPaint(m, t);
				m.emissive?.setRGB(0.25 * Math.sin(Math.PI * t), 0.16 * Math.sin(Math.PI * t), 0);
			}
			if (finale > 2.8) {
				mode = "off";
				onWin({ moves: totalMoves });
			}
			return;
		}
		if (inp.pressed.has("Escape")) return quit();

		if (anim < ANIM) {
			anim = Math.min(ANIM, anim + dt);
			apply(anim / ANIM);
			if (anim >= ANIM && pending) resolve();
		}
		if (shake > 0) {
			shake = Math.max(0, shake - dt);
			board.position.x = region.spot.x + Math.sin(shake * 60) * shake * 0.25;
		}
		// The train warning pulses so it reads even over the rails
		orangeMat.opacity = 0.7 + 0.25 * Math.sin(performance.now() / 180);
		// The waiting rider turns his head now and then
		pieces.king.rotation.y = -Math.PI / 2 + Math.sin(performance.now() / 900) * 0.25;

		if (mode !== "play") return;
		if (inp.pressed.has("KeyR")) return loadLevel(levelIndex);
		for (const [code, dir] of Object.entries(KEYS)) if (inp.pressed.has(code)) return turn(dir);
		if (canWait && inp.pressed.has("Space")) return turn([0, 0]);
		if (inp.click) {
			raycaster.setFromCamera(new THREE.Vector2((inp.click.x / innerWidth) * 2 - 1, -(inp.click.y / innerHeight) * 2 + 1), camera);
			const hit = raycaster.intersectObjects(tiles, false)[0];
			if (!hit) return;
			const { x, y } = hit.object.userData;
			const dx = x - state.px;
			const dy = y - state.py;
			if (Math.abs(dx) + Math.abs(dy) === 1) turn([dx, dy]);
			else if (canWait && !dx && !dy) turn([0, 0]);
		}
	}

	// Above the board from Alkebu's side; on the statue for the finale and the story
	function cameraTarget(pos, look) {
		if (mode === "play" || mode === "wait") {
			let size = Math.max(level.w * TILE, level.h * TILE * 1.35);
			// On a narrow screen (a phone held upright) back off until the whole width of the board fits
			const halfWide = Math.atan(Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect);
			size = Math.max(size, ((level.w * TILE) / 2 / Math.tan(halfWide)) * 1.25 / 1.13);
			look.copy(center).add(new THREE.Vector3(0, 0, 1.2));
			pos.copy(center).add(new THREE.Vector3(0, size * 0.95, size * 0.62));
		} else {
			look.copy(region.spot).add(new THREE.Vector3(0, 2.2, 0));
			pos.copy(region.spot).add(new THREE.Vector3(3.5, 3.6, 8.5));
		}
	}

	// Dev shortcut: the boards count as won, the finale and the story still play
	function skip() {
		if (mode !== "play" && mode !== "wait") return;
		pending = null;
		sting(engine, true);
		stop();
		mode = "finale";
		finale = 0;
	}

	return {
		start,
		update,
		cameraTarget,
		skip,
		// For tests from the console
		peek: () => ({ mode, level: levelIndex, moves, px: state?.px, py: state?.py }),
		get active() {
			return mode !== "off";
		},
	};
}
