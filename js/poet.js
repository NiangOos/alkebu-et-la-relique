// "La mémoire du poète": the Baol challenge around the statue of the wolofal poet.
// The riddles and their rules come from riddles.js. Here they take a shape in the world:
// each answer is written on a wooden tablet, Alkebu walks to the one she picks,
// and every right answer sends a letter flying onto the poet's big writing board.
import * as THREE from "three";
import { CSS2DObject } from "three/addons/renderers/CSS2DRenderer.js";
import { toon, noOutline, setPaint } from "./toon.js";
import { getEngine, sting, kora } from "./audio.js";
import { startQuiz, current, answer, shuffledChoices, PER_GAME, TO_WIN, RIDDLES } from "./riddles.js";

// The Baol's memory. k, t, b: the Arabic root of "to write", the alphabet wolofal borrowed. They read from right to left.
// The other memory kingdoms pass their own riddles, signs and word to start().
const BAOL = {
	riddles: RIDDLES,
	glyphs: ["ك", "ت", "ب"],
	word: "كتب",
	rtl: true,
	font: `"Geeza Pro", "Noto Naskh Arabic", "Amiri", "Arial", serif`,
	title: "La mémoire du poète",
	figure: "Le poète du wolofal",
	tip: "Ses mots lui échappent : marche jusqu'à la tablette qui dit vrai, ou touche-la.",
	done: "Les trois lettres sont réunies.",
};
let LETTERS = BAOL.glyphs;
let WORD = BAOL.word;
let GLYPH_FONT = BAOL.font;

// The layout, in a frame where +b points from the statue towards Alkebu and +a to her right
const TABLET_A = [-3.2, 0, 3.2];
const TABLET_B = 4.4;
const RING_B = 5.75;
const RING_R = 0.95;
const START_B = 9.2;
const AREA = { a: 5.6, b0: 5.0, b1: 10.8 };
const BOARD_B = -3.8;
const BOARD = { w: 6.2, h: 3.4, y: 1.3 };
const HOLD = 0.6;
const FLY = 1.1;
const easeOut = (t) => 1 - (1 - t) * (1 - t);
const smooth = (t) => t * t * (3 - 2 * t);

export function createPoetChallenge({ alkebu, camera, onWin, onLose, onQuit }) {
	const panel = document.getElementById("poet");
	const $ = (sel) => panel.querySelector(sel);

	let mode = "off";
	let pool = RIDDLES;
	let doneText = BAOL.done;
	let region = null;
	let quiz = null;
	let last = null;
	let result = null;
	let player = null;
	let engine = null;
	let armed = false;
	let clock = 0;
	let finale = 0;
	let wait = 0;
	const f = new THREE.Vector3();
	const right = new THREE.Vector3();
	const origin = new THREE.Vector3();
	const at = (a, b, y = 0) => origin.clone().addScaledVector(right, a).addScaledVector(f, b).setY(y);
	const local = (p) => {
		const d = p.clone().sub(origin);
		return { a: d.dot(right), b: d.dot(f) };
	};
	const raycaster = new THREE.Raycaster();
	const steep = new THREE.Vector3();

	// ---------- The writing board ----------

	const wood = toon("#6b4326");
	const woodDark = toon("#4a2d19");
	let canvas, ctx, paper;
	function makePaper() {
		canvas = document.createElement("canvas");
		canvas.width = 1024;
		canvas.height = Math.round((1024 * BOARD.h) / BOARD.w);
		ctx = canvas.getContext("2d");
		paper = new THREE.CanvasTexture(canvas);
		paper.colorSpace = THREE.SRGBColorSpace;
		paper.anisotropy = 4;
	}
	makePaper();
	const SLOT_X = [0.8, 0.5, 0.2];
	const lit = [0, 0, 0];
	let word = 0;
	let drawn = "";

	function drawBoard() {
		const key = lit.map((v) => v.toFixed(2)).join() + word.toFixed(2);
		if (key === drawn) return;
		drawn = key;
		const W = canvas.width;
		const H = canvas.height;
		ctx.fillStyle = "#efdfb9";
		ctx.fillRect(0, 0, W, H);
		// Faint ruled lines and a worn edge, like an old sheet of paper
		ctx.strokeStyle = "rgba(120, 80, 40, 0.13)";
		ctx.lineWidth = 3;
		for (let y = H * 0.18; y < H; y += H * 0.16) {
			ctx.beginPath();
			ctx.moveTo(W * 0.05, y);
			ctx.lineTo(W * 0.95, y);
			ctx.stroke();
		}
		const edge = ctx.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, W * 0.62);
		edge.addColorStop(0, "rgba(0,0,0,0)");
		edge.addColorStop(1, "rgba(110, 60, 20, 0.35)");
		ctx.fillStyle = edge;
		ctx.fillRect(0, 0, W, H);
		ctx.textAlign = "center";
		ctx.textBaseline = "middle";
		const apart = 1 - smooth(word);
		for (let i = 0; i < 3; i++) {
			const x = W * SLOT_X[i];
			const y = H * 0.5;
			ctx.globalAlpha = apart;
			// The empty place waiting for its letter
			ctx.setLineDash([10, 12]);
			ctx.strokeStyle = `rgba(120, 80, 40, ${0.45 * (1 - lit[i])})`;
			ctx.lineWidth = 5;
			ctx.beginPath();
			ctx.arc(x, y, H * 0.3, 0, Math.PI * 2);
			ctx.stroke();
			ctx.setLineDash([]);
			ctx.font = `bold ${Math.round(H * 0.5)}px ${GLYPH_FONT}`;
			ctx.fillStyle = "rgba(120, 80, 40, 0.12)";
			if (lit[i] < 1) ctx.fillText(LETTERS[i], x, y);
			if (lit[i] > 0) {
				ctx.globalAlpha = apart * lit[i];
				ctx.shadowColor = "#ffc93a";
				ctx.shadowBlur = 40 * lit[i];
				ctx.fillStyle = "#2a160b";
				ctx.fillText(LETTERS[i], x, y);
				ctx.shadowBlur = 0;
			}
		}
		// The three letters join into one written word
		if (word > 0) {
			ctx.globalAlpha = smooth(word);
			ctx.font = `bold ${Math.round(H * 0.62)}px ${GLYPH_FONT}`;
			// A long name shrinks until it fits across the board
			const wide = ctx.measureText(WORD).width;
			if (wide > W * 0.88) ctx.font = `bold ${Math.round(H * 0.62 * (W * 0.88) / wide)}px ${GLYPH_FONT}`;
			ctx.shadowColor = "#ffc93a";
			ctx.shadowBlur = 50;
			ctx.fillStyle = "#2a160b";
			ctx.fillText(WORD, W / 2, H * 0.5);
			ctx.shadowBlur = 0;
		}
		ctx.globalAlpha = 1;
		paper.needsUpdate = true;
	}

	function buildBoard() {
		const g = new THREE.Group();
		const add = (geo, mat, x, y, z) => {
			const m = new THREE.Mesh(geo, mat);
			m.position.set(x, y, z);
			m.castShadow = true;
			g.add(m);
			return m;
		};
		const { w, h, y } = BOARD;
		add(new THREE.BoxGeometry(w + 0.5, h + 0.5, 0.22), wood, 0, y + h / 2, 0);
		for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.28, y + 0.3, 0.28), woodDark, s * (w / 2 - 0.2), (y + 0.3) / 2, -0.05);
		// The rounded handle on top, like the tablets of the Koranic schools
		const grip = add(new THREE.CylinderGeometry(0.55, 0.55, 0.22, 20, 1, false, 0, Math.PI), wood, 0, y + h + 0.25, 0);
		grip.rotation.set(Math.PI / 2, 0, Math.PI / 2);
		const face = new THREE.Mesh(new THREE.PlaneGeometry(w, h), noOutline(new THREE.MeshBasicMaterial({ map: paper, fog: false })));
		face.position.set(0, y + h / 2, 0.12);
		g.add(face);
		return g;
	}
	let board = buildBoard();
	let boardKept = false;
	let boardRise = 0;

	// Where a letter lands on the board, in the world
	function slotPos(i) {
		// The board faces Alkebu, so its right-hand slot is on her right
		return at(SLOT_X[i] * BOARD.w - BOARD.w / 2, BOARD_B + 0.25, BOARD.y + BOARD.h / 2 + board.position.y);
	}

	// ---------- Tablets ----------

	function glyphSprite(text) {
		const c = document.createElement("canvas");
		c.width = c.height = 256;
		const g = c.getContext("2d");
		g.textAlign = "center";
		g.textBaseline = "middle";
		g.font = `bold 170px ${GLYPH_FONT}`;
		g.shadowColor = "#ffd23a";
		g.shadowBlur = 36;
		g.fillStyle = "#fff4cc";
		g.fillText(text, 128, 132);
		const t = new THREE.CanvasTexture(c);
		t.colorSpace = THREE.SRGBColorSpace;
		const s = new THREE.Sprite(noOutline(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, depthTest: false, fog: false })));
		s.renderOrder = 10;
		return s;
	}
	let flyers = LETTERS.map(glyphSprite);
	let flyersFor = LETTERS;

	const ringGeo = new THREE.RingGeometry(RING_R - 0.16, RING_R, 40);
	const fillGeo = new THREE.CircleGeometry(RING_R - 0.16, 40);
	ringGeo.rotateX(-Math.PI / 2);
	fillGeo.rotateX(-Math.PI / 2);

	const tablets = TABLET_A.map((a, i) => {
		const g = new THREE.Group();
		const mat = toon("#8a5a2e", { emissive: new THREE.Color(0, 0, 0) });
		const slab = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.9, 0.14), mat);
		slab.position.y = 1.35;
		slab.castShadow = true;
		g.add(slab);
		const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.14, 16), mat);
		grip.rotation.x = Math.PI / 2;
		grip.position.y = 2.4;
		g.add(grip);
		const foot = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.35, 0.5), toon("#4a2d19"));
		foot.position.y = 0.17;
		g.add(foot);
		const el = document.createElement("button");
		el.type = "button";
		el.className = "tablet-tag";
		el.innerHTML = `<kbd>${i + 1}</kbd><span></span>`;
		el.addEventListener("click", () => choose(i));
		const tag = new CSS2DObject(el);
		tag.position.set(0, 1.4, 0.1);
		const ringMat = noOutline(new THREE.MeshBasicMaterial({ color: "#ffd23a", transparent: true, opacity: 0.7, depthWrite: false }));
		const ring = new THREE.Mesh(ringGeo, ringMat);
		const fill = new THREE.Mesh(fillGeo, noOutline(new THREE.MeshBasicMaterial({ color: "#ffe9a0", transparent: true, opacity: 0.55, depthWrite: false })));
		return { g, a, mat, slab, el, tag, ring, ringMat, fill, choice: null, hold: 0, shake: 0, glow: 0, glowColor: new THREE.Color("#ffb01f") };
	});

	// ---------- Statue colours ----------

	let stages = [];
	let paint = [];
	let paintTo = [];
	function setStage(i, v) {
		for (const m of stages[i]) setPaint(m, v);
	}

	// ---------- Flow ----------

	function start(r, p, toward, cfg = BAOL) {
		const c = { ...BAOL, ...cfg };
		LETTERS = c.glyphs;
		WORD = c.word;
		GLYPH_FONT = c.font;
		pool = c.riddles;
		doneText = c.done;
		// The board of a woken kingdom stays there: a new one, on new paper, for this one
		if (boardKept) {
			makePaper();
			board = buildBoard();
			boardKept = false;
		}
		if (flyersFor !== LETTERS) {
			for (const s of flyers) s.removeFromParent();
			flyers = LETTERS.map(glyphSprite);
			flyersFor = LETTERS;
		}
		$(".title h2").textContent = c.title;
		$(".level span").textContent = c.figure;
		$(".tip").textContent = c.tip;
		const tally = $(".letters");
		tally.setAttribute("dir", c.rtl ? "rtl" : "ltr");
		tally.innerHTML = LETTERS.map((l) => `<i>${l}</i>`).join("");
		region = r;
		player = p;
		engine = getEngine();
		f.copy(toward).setY(0).normalize();
		right.set(f.z, 0, -f.x);
		origin.copy(region.spot);
		region.statue.rotation.y = Math.atan2(f.x, f.z);
		stages = region.statue.userData.stages;
		paint = stages.map(() => 0);
		paintTo = stages.map(() => 0);
		stages.forEach((_, i) => setStage(i, 0));

		board.position.copy(at(0, BOARD_B));
		board.rotation.y = Math.atan2(f.x, f.z);
		region.group.add(board);
		boardRise = 0;
		lit.fill(0);
		word = 0;
		drawn = "";
		drawBoard();

		for (const t of tablets) {
			t.g.position.copy(at(t.a, TABLET_B, -2.6));
			t.g.rotation.y = Math.atan2(f.x, f.z);
			t.ring.position.copy(at(t.a, RING_B, 0.05));
			t.fill.position.copy(t.ring.position).setY(0.06);
			t.fill.scale.setScalar(0.001);
			region.group.add(t.g, t.ring, t.fill);
			t.g.add(t.tag);
		}
		for (const s of flyers) s.visible = false;
		region.group.add(...flyers);

		player.pos.copy(at(0, START_B));
		player.facing = Math.atan2(-f.x, -f.z);
		alkebu.group.position.copy(player.pos);
		alkebu.group.rotation.y = player.facing;

		quiz = startQuiz(last, Math.random, pool);
		finale = 0;
		clock = 0;
		drawTally();
		panel.classList.add("on");
		ask();
	}

	function ask() {
		const riddle = current(quiz);
		const choices = shuffledChoices(riddle);
		tablets.forEach((t, i) => {
			t.choice = choices[i];
			t.el.querySelector("span").textContent = choices[i].text;
			t.hold = 0;
			t.glow = 0;
			t.mat.color.set("#8a5a2e");
			t.el.classList.remove("right", "wrong");
		});
		$(".level b").textContent = `Souvenir ${quiz.index + 1} sur ${PER_GAME}`;
		$(".question").textContent = riddle.question;
		$(".tip").hidden = false;
		say("");
		$(".go").hidden = true;
		// Standing on a ring when the tablets come up does not count as an answer
		armed = !tablets.some((t) => inRing(t));
		mode = "rise";
		wait = 0;
	}

	function inRing(t) {
		return player.pos.distanceTo(t.ring.position.clone().setY(0)) < RING_R;
	}

	function choose(i) {
		if (mode !== "ask") return;
		const t = tablets[i];
		const riddle = current(quiz);
		result = answer(quiz, t.choice.index);
		quiz = result.state;
		// She turns to the tablet she chose
		player.facing = Math.atan2(t.g.position.x - player.pos.x, t.g.position.z - player.pos.z);
		for (const o of tablets) o.hold = 0;
		$(".tip").hidden = true;
		if (result.correct) {
			sting(engine, true);
			t.glow = 1;
			t.glowColor.set("#ffb01f");
			t.el.classList.add("right");
			const n = quiz.right - 1;
			const s = flyers[n];
			s.userData = { from: t.g.position.clone().setY(1.6 + (t.g.position.y || 0)), slot: n, t: 0 };
			s.position.copy(s.userData.from);
			s.visible = true;
			// The statue takes a little colour with each letter
			if (n < stages.length - 1) paintTo[n] = 1;
			say(`Bonne réponse ! ${result.explain}`, "good");
		} else {
			sting(engine, false);
			t.shake = 0.6;
			t.mat.color.set("#5a4636");
			const good = tablets.find((o) => o.choice.index === riddle.answer);
			good.glow = 1;
			good.glowColor.set("#7ad06a");
			t.el.classList.add("wrong");
			good.el.classList.add("right");
			say(`Ce n'était pas ça. ${result.explain}`, "bad");
		}
		drawTally();
		mode = "reveal";
		wait = 0;
	}

	function drawTally() {
		const letters = panel.querySelectorAll(".letters i");
		letters.forEach((el, i) => el.classList.toggle("on", i < quiz.right));
		panel.querySelectorAll(".misses i").forEach((el, i) => el.classList.toggle("on", i < quiz.wrong));
	}

	function next() {
		if (result.over === "win") {
			say(doneText, "good");
			$(".go").hidden = true;
			mode = "finale";
			finale = 0;
			for (const t of tablets) t.tag.visible = false;
			return;
		}
		if (result.over === "lose") {
			last = quiz;
			stop();
			return onLose();
		}
		mode = "sink";
		wait = 0;
		$(".go").hidden = true;
		for (const t of tablets) t.tag.visible = false;
	}

	function stop() {
		mode = "off";
		panel.classList.remove("on");
		for (const t of tablets) {
			t.tag.removeFromParent();
			t.g.removeFromParent();
			t.ring.removeFromParent();
			t.fill.removeFromParent();
		}
		for (const s of flyers) s.removeFromParent();
		if (word >= 1) return keepBoard();
		board.removeFromParent();
		stages.forEach((_, i) => setStage(i, 0));
		for (const m of stages.flat()) m.emissive?.setRGB(0, 0, 0);
	}

	// Once the word is written the board stays behind the poet: the camera and Alkebu go around it
	function keepBoard() {
		boardKept = true;
		board.position.y = 0;
		board.traverse((m) => m.isMesh && region.blockers.push(m));
		for (let k = -1; k <= 1; k += 0.25) {
			const p = at(k * (BOARD.w / 2), BOARD_B);
			region.colliders.push({ x: p.x, z: p.z, r: 0.45 });
		}
	}

	function quit() {
		last = quiz;
		stop();
		onQuit();
	}

	function say(text, kind = "") {
		const msg = $(".msg");
		msg.textContent = text;
		msg.className = "msg" + (text ? " on" : "") + (kind ? ` ${kind}` : "");
	}

	// Keeps her in front of the tablets, between the rings and the camera
	function constrain(pos) {
		const { a, b } = local(pos);
		const ca = Math.max(-AREA.a, Math.min(AREA.a, a));
		const cb = Math.max(AREA.b0, Math.min(AREA.b1, b));
		if (ca !== a || cb !== b) pos.copy(at(ca, cb));
	}

	// ---------- Frame ----------

	function update(dt, inp) {
		if (mode === "off") return;
		clock += dt;
		wait += dt;
		if (mode !== "finale" && inp.pressed.has("Escape")) return quit();

		boardRise = Math.min(1, boardRise + dt / 1.3);
		board.position.y = (easeOut(boardRise) - 1) * 6;

		// Tablets come up for a riddle and go down between two
		const up = mode === "rise" || mode === "ask" || mode === "reveal" || mode === "explain";
		for (const t of tablets) {
			const y = t.g.position.y;
			const target = up ? 0 : -2.6;
			t.g.position.y = y + (target - y) * Math.min(1, dt * (up ? 5 : 7));
			t.shake = Math.max(0, t.shake - dt);
			t.g.rotation.z = Math.sin(t.shake * 50) * t.shake * 0.25;
			t.glow = Math.max(0.35 * (t.glow > 0), t.glow - dt * 0.5);
			const pulse = t.glow * (0.6 + 0.4 * Math.sin(clock * 8));
			t.mat.emissive.copy(t.glowColor).multiplyScalar(0.7 * pulse);
			const ready = mode === "ask";
			t.ringMat.opacity = ready ? 0.5 + 0.3 * Math.sin(clock * 3 + t.a) : Math.max(0, t.ringMat.opacity - dt * 3);
			t.fill.scale.setScalar(Math.max(0.001, t.hold / HOLD));
			t.tag.visible = up && t.g.position.y > -0.4 && mode !== "finale";
		}

		// Letters fly from the chosen tablet to their place on the board
		for (const s of flyers) {
			if (!s.visible || !s.userData.from) continue;
			const u = s.userData;
			u.t = Math.min(1, u.t + dt / FLY);
			const to = slotPos(u.slot);
			const k = smooth(u.t);
			s.position.lerpVectors(u.from, to, k);
			s.position.y += Math.sin(Math.PI * u.t) * 2.2;
			s.scale.setScalar(1.1 + 1.3 * Math.sin(Math.PI * u.t) + 0.6 * k);
			if (u.t >= 1) {
				s.visible = false;
				u.from = null;
				u.landed = 0;
				kora(engine, [392, 523.25, 659.25][u.slot], engine.ctx.currentTime, 0.9);
				kora(engine, [587.33, 784, 987.77][u.slot], engine.ctx.currentTime + 0.12, 0.6);
				lit[u.slot] = 0.001;
			}
		}
		for (let i = 0; i < 3; i++) if (lit[i] > 0 && lit[i] < 1) lit[i] = Math.min(1, lit[i] + dt * 2.5);

		// Statue colours ease towards their target
		paint.forEach((v, i) => {
			if (v === paintTo[i]) return;
			paint[i] = Math.min(paintTo[i], v + dt / 1.2);
			setStage(i, paint[i]);
		});

		if (mode === "rise") {
			if (wait > 0.45) mode = "ask";
		} else if (mode === "ask") {
			if (!tablets.some((t) => inRing(t))) armed = true;
			for (let i = 0; i < 3; i++) if (inp.pressed.has(`Digit${i + 1}`) || inp.pressed.has(`Numpad${i + 1}`)) return choose(i);
			for (const t of tablets) {
				if (armed && inRing(t)) t.hold += dt;
				else t.hold = Math.max(0, t.hold - dt * 2);
				if (t.hold >= HOLD) return choose(tablets.indexOf(t));
			}
			if (inp.click) {
				raycaster.setFromCamera(new THREE.Vector2((inp.click.x / innerWidth) * 2 - 1, -(inp.click.y / innerHeight) * 2 + 1), camera);
				const hit = raycaster.intersectObjects(tablets.map((t) => t.g), true)[0];
				if (hit) return choose(tablets.findIndex((t) => t.g === hit.object.parent));
			}
		} else if (mode === "reveal") {
			// Time for the letter to land, or for the wrong tablet to shake
			if (wait > (result.correct ? FLY + 0.2 : 0.7)) {
				mode = "explain";
				$(".go").hidden = false;
				// On a phone the panel scrolls: bring the explanation and its button into view
				panel.scrollTo({ top: panel.scrollHeight, behavior: "smooth" });
			}
		} else if (mode === "explain") {
			if (inp.pressed.has("Enter") || inp.pressed.has("Space") || inp.pressed.has("KeyE")) next();
		} else if (mode === "sink") {
			if (wait > 0.45) ask();
		} else if (mode === "finale") {
			finale += dt;
			word = Math.min(1, finale / 1.4);
			const t = Math.min(1, finale / 2.4);
			stages.forEach((_, i) => {
				paint[i] = paintTo[i] = Math.max(paint[i], t);
				setStage(i, paint[i]);
			});
			for (const m of stages.flat()) m.emissive?.setRGB(0.25 * Math.sin(Math.PI * t), 0.16 * Math.sin(Math.PI * t), 0);
			if (finale > 3) {
				stop();
				last = null;
				onWin({ right: quiz.right, wrong: quiz.wrong });
				return;
			}
		}
		drawBoard();
	}

	// From behind Alkebu, high enough to read the board over the statue; on the statue for the finale
	function cameraTarget(pos, look) {
		if (mode === "finale") {
			look.copy(at(0, 0, 2.6));
			pos.copy(at(2.2, 9.5, 4.4));
			return;
		}
		look.copy(at(0, 2.6, 1.9));
		pos.copy(at(0, 16, 7.4));
		// On a narrow screen move away until the three tablets fit across,
		// rising rather than backing off, so the decor of the next island does not come in between
		const halfWide = Math.atan(Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect);
		const need = 5 / Math.tan(halfWide);
		const have = pos.distanceTo(look) - 2;
		if (need > have) {
			const t = Math.min(1, (need / have - 1) / 0.6);
			const off = pos.clone().sub(look).normalize().lerp(steep.set(0, 0.76, 0).addScaledVector(f, 0.65), t).normalize();
			pos.copy(look).addScaledVector(off, need + 2);
		}
	}

	// Dev shortcut: every letter lights up, the finale and the story still play
	function skip() {
		if (mode === "off" || mode === "finale") return;
		sting(engine, true);
		for (let i = 0; i < 3; i++) lit[i] = 1;
		for (const s of flyers) s.visible = false;
		quiz = { ...quiz, right: TO_WIN, over: "win" };
		result = { over: "win" };
		drawTally();
		next();
	}

	return {
		start,
		update,
		constrain,
		cameraTarget,
		skip,
		// The direction to walk in: from the camera towards the statue
		get yaw() {
			return Math.atan2(f.x, f.z);
		},
		peek: () => ({ mode, quiz, armed, tablets: tablets.map((t) => t.choice?.text) }),
		get active() {
			return mode !== "off";
		},
	};
}
